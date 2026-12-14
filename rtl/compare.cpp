// For each edge drive asynchronous instruction/data memories, check the commit bus,
// then latch precisely the value produced by the DUT. No reference data drives it.
#include <vector>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <chrono>
#include <string>
#include <algorithm>
#include <array>
using u=uint32_t;
template<class T> std::vector<T> readfile(std::string file,bool opt=false){
  std::ifstream f(file,std::ios::binary|std::ios::ate);
  if(!f){if(opt)return {};throw std::runtime_error(file);}
  auto n=f.tellg();f.seekg(0);
  std::vector<T> a(size_t(n)/sizeof(T));f.read((char*)a.data(),n);
  if(!f||size_t(n)%sizeof(T))throw std::runtime_error("bad input");
  return a;
}
struct Commit {u pc,ins,tag,value;};
#ifdef BOOLEAN
#include "../build/gates.h"
struct Core {
  std::array<unsigned char,wirecount> w{};
  std::array<unsigned char,sizeof(ff)/sizeof(unsigned)/2> tmp{};
  std::vector<uint16_t> cells;
  template<size_t N> u read(const unsigned(&bits)[N]){
    u value=0;for(unsigned j=0;j<N;j++)value|=u(w[bits[j]])<<j;return value;
  }
  template<size_t N> void send(const unsigned(&bits)[N],u value){
    for(unsigned j=0;j<N;j++)w[bits[j]]=(value>>j)&1;
  }
  void settle(){
    const auto* ins=cells.data();
    for(u i=startwire;i<wirecount;i++,ins+=2){
      u b=ins[1];
      w[i]=(w[ins[0]]&w[b&32767])^(b>>15);
    }
  }
  void tick(){
    for(u j=0;j<tmp.size();j++)tmp[j]=w[ff[j*2+1]];
    for(u j=0;j<tmp.size();j++)w[ff[j*2]]=tmp[j];
  }
  Core(){
    cells=readfile<uint16_t>("build/nodes.bin");
    if(cells.size()!=2*(wirecount-startwire)||wirecount>=32768)throw std::runtime_error("bad net");
    for(auto& x:cells)if(x==65535)x=32769;
    w[1]=1;send(bit_reset,1);settle();tick();send(bit_reset,0);
  }
  Commit next(std::vector<u>& m){
    u pc=read(bit_pc),ins=m[pc];send(bit_ins,ins);settle();
    u addr=read(bit_addr);
    if((ins>>24)==5){send(bit_data,m[addr]);settle();}
    u tag=0,v=0;
    if(read(bit_wr)){tag=0x100000|addr;v=read(bit_store);m[addr]=v;}
    if(read(bit_writeback)){tag=read(bit_dest);v=read(bit_result);}
    if(read(bit_halt))tag=read(bit_illegal)?0x300000:0x200000;
    tick();return {pc,ins,tag,v};
  }
};
#else
#include "../build/core.cc"
struct Core {
  cxxrtl_design::p_firefly c;
  void rising(){c.p_clk.set(true);c.step();c.p_clk.set(false);c.step();}
  Core(){
    c.p_reset.set(true);c.p_clk.set(false);c.step();rising();c.p_reset.set(false);c.step();
  }
  Commit next(std::vector<u>& m){
    u pc=c.p_pc.get<u>(),ins=m[pc];c.p_ins.set(ins);c.step();
    u addr=c.p_addr.get<u>();c.p_data.set(m[addr]);c.step();
    u tag=0,v=0;
    if(c.p_wr.get<bool>()){tag=0x100000|addr;v=c.p_store.get<u>();m[addr]=v;}
    if(c.p_writeback.get<bool>()){tag=c.p_dest.get<u>();v=c.p_result.get<u>();}
    if(c.p_halt.get<bool>())tag=c.p_illegal.get<bool>()?0x300000:0x200000;
    rising();return {pc,ins,tag,v};
  }
};
#endif
int play(int only){
  const auto image=readfile<u>("build/cart.bin"),code=readfile<u>("build/game.bin");
  if(only<0||only>6||image.size()!=262144||code.size()>32768)return 2;
  uint64_t total=0,frames=0;
  for(int i=0;i<6;i++){
    if(only && only!=i+1)continue;
    auto m=image;
    std::copy(code.begin(),code.end(),m.begin());
    m[262100]=i;
    Core chip;
    const auto keys=readfile<u>("build/route"+std::to_string(i)+".bin"),checks=readfile<u>("build/check"+std::to_string(i)+".bin");
    if(keys.empty()||checks.size()!=keys.size()*5)return 1;
    auto snapshot=readfile<u>("build/snapshot"+std::to_string(i)+".bin");
    std::vector<u> ref(image.size(),0);
    size_t cursor=0;
    u n=0;
    for(size_t j=0;j<keys.size();j++){
      m[262129]=keys[j];
      while(true){
        auto v=chip.next(m);n++;
        if(n>checks[5*j]||(v.tag>>20)>=2)throw std::runtime_error("frame boundary");
        if(v.tag==(0x100000|262128))break;
      }
      u hash=2166136261u;
      for(int t=196608;t<254208;t++)hash=(hash^m[t])*16777619u;
      if(n!=checks[5*j]||hash!=checks[5*j+1]||m[262107]!=checks[5*j+2]||m[262102]!=checks[5*j+3]||m[262105]!=checks[5*j+4])throw std::runtime_error("screen or game state mismatch");
      for(;;){
        u a=snapshot.at(cursor++);
        if(a==0xffffffffu)break;
        ref.at(a)=snapshot.at(cursor++);
      }
      if(m!=ref){
        auto at=std::mismatch(m.begin(),m.end(),ref.begin()).first-m.begin();
        std::cerr<<"stage "<<i+1<<" frame "<<j+1<<" address "<<at<<" actual "<<m[at]<<" expected "<<ref[at]<<std::endl;
        return 1;
      }
    }
    if(cursor!=snapshot.size())return 1;
    std::cout<<"stage "<<i+1<<" matched frames="<<keys.size()<<" cycles="<<n<<" stars="<<m[262102]<<" won="<<m[262105]<<" falls="<<m[262106]<<std::endl;
    if(m[262105]!=1||m[262102]!=3||m[262106])return 1;
    total+=n;frames+=keys.size();
  }
  std::cout<<"PASS game  cycles="<<total<<"  frameHashes="<<frames<<"  RGB words compared="<<frames*57600<<"  RAM words compared="<<frames*262144<<std::endl;
  return 0;
}
int main(int argc,char**argv){
  if(argc<2)return 2;
  if(std::string(argv[1])=="game")return play(argc==3?std::stoi(argv[2]):0);
  auto now=std::chrono::steady_clock::now();
  std::string file="build/"+std::string(argv[1]);
  Core chip;
  auto m=readfile<u>(file+".start"),goal=readfile<u>(file+".end"),keys=readfile<u>(file+".keys",true);
  auto trace=readfile<Commit>(file+".trace");
  if(m.size()!=262144||goal.size()!=262144||trace.empty())return 3;
  unsigned frames=0,stores=0,wb=0;
  for(size_t i=0;i<trace.size();i++){
    if(!keys.empty())m[262129]=frames<keys.size()?keys[frames]:0;
    auto a=chip.next(m),r=trace[i];
    if(a.pc!=r.pc||a.ins!=r.ins||a.tag!=r.tag||a.value!=r.value){
      std::cerr<<"FAIL cycle "<<i<<std::hex<<" actual: "<<a.pc<<" "<<a.ins<<" "<<a.tag<<" "<<a.value
               <<" expected: "<<r.pc<<" "<<r.ins<<" "<<r.tag<<" "<<r.value<<std::endl;
      return 1;
    }
    frames+=(a.tag==(0x100000|262128));stores+=(a.tag>>20)==1;wb+=a.tag>0&&a.tag<=15;
    if(i && i%500000==0)std::cout<<"matched "<<i<<std::endl;
  }
  if(m!=goal){std::cerr<<"memory differs"<<std::endl;return 4;}
  double dur=std::chrono::duration<double>(std::chrono::steady_clock::now()-now).count();
  std::cout<<"PASS "<<argv[1]<<"  cycles="<<trace.size()<<"  regWrites="<<wb<<"  stores="<<stores
           <<"  frames="<<frames<<"  wordsCompared="<<m.size()<<"  seconds="<<dur<<std::endl;
}
