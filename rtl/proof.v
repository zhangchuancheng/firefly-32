// Independent behavioral specification for every arithmetic/logic select code.
// The multiplier, state elements and CPU control are verified separately by traces.
module obligation(input [31:0] a,b, input [3:0] fn, output diff);
  reg [31:0] refval;
  wire [31:0] actual;
  logic32 dut(a,b,fn,actual);
  always @* case(fn)
    0: refval=a+b;
    1: refval=a-b;
    2: refval=a&b;
    3: refval=a|b;
    4: refval=a^b;
    5: refval=a<<b[4:0];
    6: refval=a>>b[4:0];
    7: refval=$signed(a)>>>b[4:0];
    8: refval=a==b;
    9: refval=a!=b;
    10: refval=$signed(a)<$signed(b);
    11: refval=$signed(a)<=$signed(b);
    12: refval=$signed(a)>$signed(b);
    13: refval=$signed(a)>=$signed(b);
    default: refval=0;
  endcase
  assign diff=actual!=refval;
endmodule
