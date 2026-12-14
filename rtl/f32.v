// Firefly-32. One rising edge per instruction. External asynchronous word buses.
// Each full adder is built from XOR, AND and OR; an XOR with sub inverts b.
module chain32(input [31:0] a,b, input sub, output [31:0] y, output cout);
  wire c [0:32];
  assign c[0] = sub;
  genvar i;
  generate for (i=0;i<32;i=i+1) begin: slice
    wire bx = b[i] ^ sub;
    wire prop = a[i] ^ bx;
    assign y[i] = prop ^ c[i];
    assign c[i+1] = (a[i] & bx) | (c[i] & prop);
  end endgenerate
  assign cout = c[32];
endmodule

module logic32(input [31:0] a,b, input [3:0] fn, output reg [31:0] res);
  wire [31:0] sum;
  wire carry;
  chain32 u(a,b,fn!=0,sum,carry);
  wire equal = ~|(a ^ b);
  wire less = (a[31]^b[31]) ? a[31] : ~carry;
  wire [31:0] l [0:5];
  wire [31:0] r [0:5];
  assign l[0]=a;
  assign r[0]=a;
  wire signfill = fn==7 && a[31];
  genvar j;
  generate for (j=0;j<5;j=j+1) begin: muxes
    localparam N=(1<<j);
    assign l[j+1]=b[j] ? {l[j][31-N:0],{N{1'b0}}} : l[j];
    assign r[j+1]=b[j] ? {{N{signfill}},r[j][31:N]} : r[j];
  end endgenerate
  always @* begin
    case(fn)
      0,1: res=sum;
      2: res=a&b;
      3: res=a|b;
      4: res=a^b;
      5: res=l[5];
      6,7: res=r[5];
      8: res={31'b0,equal};
      9: res={31'b0,!equal};
      10: res={31'b0,less};
      11: res={31'b0,less|equal};
      12: res={31'b0,!(less|equal)};
      13: res={31'b0,!less};
      default: res=0;
    endcase
  end
endmodule

module firefly(input clk, reset, input [31:0] ins, data,
  output reg [17:0] pc, output [17:0] addr,output [31:0] store,
  output wr, halt, illegal, output writeback,output [3:0] dest,output [31:0] result,
  output [17:0] pcnext);
  wire [7:0] op=ins[31:24];
  wire [3:0] rd=ins[23:20], ra=ins[19:16], rb=ins[15:12];
  wire [31:0] regs[0:15];
  assign regs[0]=0;
  wire [31:0] a=regs[ra];
  wire [31:0] b=regs[rb];
  wire [31:0] d=regs[rd];
  wire [31:0] imm={{16{ins[15]}},ins[15:0]};
  wire [31:0] offset=a+imm;
  wire [31:0] alu;
  logic32 gates(a,b,op[3:0],alu);
  wire [17:0] npc=pc+18'd1;
  wire isalu=(op>=16 && op<=30);
  assign illegal=!(op<=10 || isalu);
  assign halt=illegal || op==0;
  assign addr=offset[17:0];
  assign store=d;
  assign wr=!reset && op==6;
  assign dest=rd;
  assign writeback=!reset && (rd!=0) && ((op>=1 && op<=5) || isalu || op==9);
  assign result=(op==1)?{{12{ins[19]}},ins[19:0]}:
                (op==2)?{ins[15:0],16'b0}:
                (op==3)?offset:
                (op==4)?a|{16'b0,ins[15:0]}:
                (op==5)?data:
                (op==9)?{14'b0,npc}:
                (op==30)?a*b:alu;
  wire taken=(op==7 && d==0)||(op==8 && d!=0)||op==9;
  assign pcnext=halt?pc:taken?ins[17:0]:(op==10)?d[17:0]:npc;
  genvar k;
  generate for(k=1;k<16;k=k+1) begin: bank
    reg [31:0] word;
    always @(posedge clk)
      if(reset) word<=0;
      else if(writeback && rd==k) word<=result;
    assign regs[k]=word;
  end endgenerate
  always @(posedge clk) pc<=reset?0:pcnext;
endmodule
