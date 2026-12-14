"""Host bootstrap. Translate Glow source into a *first*, deliberately plain F32 binary.
No seed binary or external compiler for the target is needed. No parser is shared with Glow.
"""
from pathlib import Path
import sys, ast, re, struct
from dataclasses import dataclass
OPS=['|','^','&','== !=','< > <= >=','<< >> >>>','+ -','*']
PRE={item:i+1 for i,line in enumerate(OPS) for item in line.split()}
ALU=dict(zip('+ - & | ^ << >>> >> == != < <= > >= *'.split(),range(16,31)))
ZERO,ACC,LEFT,SP,FP,LINK=0,1,2,13,14,15
def encode(op,d=0,a=0,b=0):return ((op<<24)|(d<<20)|(a<<16)|b)&0xffffffff
def tokens(src):
    rx=re.compile(r"//[^\n]*|\s+|'[^'\n]{1,4}'|[A-Za-z_]\w*|\d+|>>>|<<|>>|==|!=|<=|>=|.")
    for t in rx.finditer(src):
        s=t[0]
        if not s.isspace() and not s.startswith('//'):yield s
    yield '<EOF>'

class Seed:
    def __init__(self,source):
        self.it=tokens(source);self.t=next(self.it)
        self.words=[];self.fn={};self.refs=[];self.globals={};self.constants={}
        self.locals={};self.argc=0
    def error(self,what):raise SyntaxError(what+' near '+self.t+' in '+getattr(self,'in_fn','file'))
    def take(self,t=None):
        if t and self.t!=t:self.error('expected '+t)
        was=self.t;self.t=next(self.it);return was
    def eat(self,t):
        if self.t==t:self.take();return True
        return False
    def emit(self,*args):
        self.words.append(encode(*args));return len(self.words)-1
    def loadnum(self,n):
        if -524288<=n<524288:self.emit(1,1,0,n&1048575)
        else:self.emit(2,1,0,(n>>16)&65535);self.emit(4,1,1,n&65535)
    def num(self):
        s=self.take()
        if s.startswith("'"):return int.from_bytes(s[1:-1].encode('ascii'),'big')
        return int(s)
    def variable(self,name,write=False):
        op=6 if write else 5
        if name in self.locals:self.emit(op,1,FP,self.locals[name]&65535)
        elif name in self.globals:
            self.emit(1,3,0,self.globals[name]);self.emit(op,1,3)
        elif not write and name in self.constants:self.loadnum(self.constants[name])
        else:self.error('unknown variable '+name)
    def push(self):
        self.emit(6,ACC,SP);self.emit(3,SP,SP,1)
    def pop(self):
        self.emit(3,SP,SP,65535);self.emit(5,LEFT,SP)
    def expr(self,level=1):
        if self.t[0].isdigit() or self.t.startswith("'"):self.loadnum(self.num())
        elif self.eat('('):self.expr();self.take(')')
        elif self.eat('!'):self.expr(10);self.emit(24,1,1)
        elif self.eat('-'):self.expr(10);self.emit(17,1,0,1<<12)
        elif self.eat('ram'):
            self.take('[');self.expr();self.take(']');self.emit(5,1,1)
        else:
            name=self.take()
            if self.eat('('):
                count=0
                if self.t!=')':
                    while True:
                        self.expr();self.push();count+=1
                        if not self.eat(','):break
                self.take(')');self.refs.append((self.emit(9,LINK),name,count))
            else:self.variable(name)
        while PRE.get(self.t,0)>=level:
            op=self.take();self.push();self.expr(PRE[op]+1)
            self.pop();self.emit(ALU[op],1,2,1<<12)
    def leave(self):
        self.emit(5,LINK,FP);self.emit(3,SP,FP,(-self.argc)&65535)
        self.emit(5,FP,FP,1);self.emit(10,LINK)
    def block(self):
        self.take('{')
        while not self.eat('}'):
            if self.eat('if'):
                self.take('(');self.expr();self.take(')')
                p=self.emit(7,1);self.block()
                if self.eat('else'):
                    q=self.emit(9);self.words[p]|=len(self.words);p=q;self.block()
                self.words[p]|=len(self.words)
            elif self.eat('loop'):
                p=len(self.words);self.take('(');self.expr();self.take(')')
                q=self.emit(7,1);self.block();self.emit(9,0,0,p);self.words[q]|=len(self.words)
            elif self.eat('ret'):self.expr();self.take(';');self.leave()
            elif self.eat('stop'):self.take(';');self.emit(0)
            elif self.eat('ram'):
                self.take('[');self.expr();self.take(']');self.push();self.take('=')
                self.expr();self.pop();self.emit(6,1,2);self.take(';')
            else:
                new=self.eat('var')
                name=self.take()
                if new:
                    if name in self.locals:self.error('duplicate local '+name)
                    self.locals[name]=len(self.locals)-self.argc+2
                if self.eat('='):
                    self.expr();self.variable(name,True)
                elif not new and self.eat('('):
                    count=0
                    if self.t!=')':
                        while True:
                            self.expr();self.push();count+=1
                            if not self.eat(','):break
                    self.take(')');self.refs.append((self.emit(9,LINK),name,count))
                else:self.error('expected assignment/call')
                self.take(';')
    def compile(self):
        self.emit(1,SP,0,40960)
        self.refs.append((self.emit(9,LINK),'main',0));self.emit(0)
        while self.t!='<EOF>':
            if self.eat('def'):
                name=self.take();self.take('=');n=self.num();self.constants[name]=n;self.take(';')
            elif self.eat('var'):
                name=self.take();self.globals[name]=32768+len(self.globals);self.take(';')
            else:
                self.take('fn');name=self.take();self.in_fn=name;self.take('(')
                params=[]
                if self.t!=')':
                    while True:
                        params.append(self.take())
                        if not self.eat(','):break
                self.take(')');self.argc=len(params);self.fn[name]=(len(self.words),self.argc)
                self.locals={n:i-self.argc for i,n in enumerate(params)}
                self.emit(6,LINK,SP,0);self.emit(6,FP,SP,1);self.emit(3,FP,SP)
                alloc=self.emit(3,SP,SP);self.block()
                self.words[alloc]|=len(self.locals)-self.argc+2
                self.loadnum(0);self.leave()
        for p,n,k in self.refs:
            address,argc=self.fn[n]
            if k!=argc:self.error('arity of '+n)
            self.words[p]|=address
        if len(self.words)>32768:raise OverflowError
        return struct.pack('<%dI'%len(self.words),*self.words)

if __name__=='__main__':
    path=Path(sys.argv[1] if len(sys.argv)>1 else 'toolchain/glow.gl')
    dst=Path(sys.argv[2] if len(sys.argv)>2 else 'build/seed.bin')
    obj=Seed(path.read_text(encoding='utf-8')).compile()
    dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(obj)
    print('seed built,',len(obj)//4,'instructions')
