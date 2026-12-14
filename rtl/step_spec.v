// Architectural transition, written separately from the structural CPU.
// The two reads (ins, data) are unconstrained. No reset or initial-state assumptions.
// At time 2 compare both results of the single edge at time 1.
module stepcheck(input clk,reset,input [31:0] ins,data,output diff,
  output [17:0] before_pc,output [17:0] expected_pc,output [7:0] op);
  wire [511:0] state;
  wire [17:0] addr;
  wire [31:0] store,wb_data;
  wire write,halt,illegal,wb;
  wire [3:0] wb_dest;
  firefly dut(.snapshot(state),.clk(clk),.reset(reset),.ins(ins),.data(data),
      .pc(before_pc),.addr(addr),.store(store),.wr(write),.halt(halt),.illegal(illegal),
      .writeback(wb),.dest(wb_dest),.result(wb_data));
  assign op=ins[31:24];
  wire [3:0] dst=ins[23:20];
  wire [31:0] rf[0:15];
  genvar k;
  generate for(k=0;k<16;k=k+1)begin: read_state
    assign rf[k]=state[32*k+:32];
  end endgenerate
  wire [31:0] x=rf[ins[19:16]],y=rf[ins[15:12]],z=rf[dst];
  wire [31:0] offset=x+{{16{ins[15]}},ins[15:0]};
  wire [17:0] advance=before_pc+1;
  reg [17:0] target;
  reg [31:0] value;
  reg writes,stores,stop,invalid;
  always @* begin
    writes=1;stores=0;stop=0;invalid=0;value=0;target=advance;
    case(op)
      0:begin stop=1;writes=0;target=before_pc;end
      1:value={{12{ins[19]}},ins[19:0]};
      2:value={ins[15:0],16'b0};
      3:value=offset;
      4:value=x|{16'b0,ins[15:0]};
      5:value=data;
      6:begin writes=0;stores=1;end
      7:begin writes=0;if(!z)target=ins[17:0];end
      8:begin writes=0;if(z)target=ins[17:0];end
      9:begin target=ins[17:0];value={14'b0,advance};end
      10:begin writes=0;target=z[17:0];end
      16:value=x+y;
      17:value=x-y;
      18:value=x&y;
      19:value=x|y;
      20:value=x^y;
      21:value=x<<y[4:0];
      22:value=x>>y[4:0];
      23:value=$signed(x)>>>y[4:0];
      24:value=x==y;
      25:value=x!=y;
      26:value=$signed(x)<$signed(y);
      27:value=$signed(x)<=$signed(y);
      28:value=$signed(x)>$signed(y);
      29:value=$signed(x)>=$signed(y);
      30:value=x*y;
      default:begin writes=0;stop=1;invalid=1;target=before_pc;end
    endcase
  end
  reg [511:0] next_state;
  reg [17:0] check_pc;
  reg bad_bus;
  assign expected_pc=check_pc;
  wire commit=writes && (dst!=0) && !reset;
  always @(posedge clk) begin
    check_pc<=reset?0:target;
    bad_bus<=(write!=(stores&&!reset)) || (halt!=stop) || (illegal!=invalid)
          || (wb!=commit) || (commit && (wb_dest!=dst || wb_data!=value))
          || ((stores || op==5) && addr!=offset[17:0]) || (stores && store!=z);
    next_state[31:0]<=0;
  end
  generate for(k=1;k<16;k=k+1) begin: write_state
    always @(posedge clk)next_state[32*k+:32]<=reset?0:(writes&&dst==k)?value:rf[k];
  end endgenerate
  assign diff=bad_bus || (state!=next_state) || (before_pc!=check_pc);
endmodule
