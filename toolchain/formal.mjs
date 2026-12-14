// Generate observation wires for verification without altering the synthesized source.
import fs from 'node:fs';
const rtl=fs.readFileSync('rtl/f32.v','utf8');
const view=rtl.replace('module firefly(','module firefly(output [511:0] snapshot,')
  .replace('wire [31:0] a=regs[ra];',`genvar obs;
  generate for(obs=0;obs<16;obs=obs+1)begin: observation
    assign snapshot[32*obs+:32]=regs[obs];
  end endgenerate
  wire [31:0] a=regs[ra];`);
const broken=view.replace('taken?ins[17:0]:','taken?(ins[17:0] ^ {17\'d0,(op==7)}):');
if(view===rtl||view===broken||!view.includes('snapshot['))throw Error('RTL probe mismatch');
for(const [name,data] of [['edge',view],['negative',broken]]){
  fs.writeFileSync('build/'+name+'.v',data);
  fs.writeFileSync('build/'+name+'.ys',`read_verilog build/${name}.v rtl/step_spec.v
prep -top stepcheck -flatten
opt -full
check -assert
sat -seq 2 -prove diff 0 -prove-skip 1 ${name==='edge'?'-verify':'-falsify'} -show-inputs -show-outputs -timeout 100
`);
}
