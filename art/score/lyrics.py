"""Original spoken source for Light Trails, Red Sector and Freefall."""
from speech import record
A={
 'a1': 'Leave a light across the sky!',
 'a2': 'Let it hang there when we fly!',
 'a3': 'Paint the dark in blue and gold!',
 'a4': 'Leave a light and let it glow!',
 'a5': 'Rain on the roof ticks out the time.',
 'a6': 'Red in the mirror, closing in.',
 'a7': 'Drops on the glass all take to flight.',
 'a8': 'Catch me where the sky begins!',
 'a9': 'Count the white lines!',
 'a10':'Two by two!',
 'a11':'When the road unwinds!',
 'a12':"I'm coming through!",
 'a13':'Let it glow!',
 'a14':'Way up high!',
 'a15':'Oh!',
}
B={
 'b1':'Kick that needle past the red!',
 'b2':'I can feel the road ahead!',
 'b3':'Cut to black, then flash to white!',
 'b4':'Shake the whole block wide awake tonight!',
 'b5':'Back on the grid with a chip in the paint.',
 'b6':"Team on the radio telling me to wait.",
 'b7':"I got one clean shot, one gap to take.",
 'b8':"Inside line and I hit that brake!",
 'b9':'Tap, tap, slide, then I straighten it out.',
 'b10':'Walls go quiet when the tires get loud.',
 'b11':'Punch through the tunnel, now the lights cut out.',
 'b12':"Get a little closer, hear the whole crowd!",
 'b13':'Go!',
 'b14':'Bring it back!',
 'b15':'All the way!',
 'b16':'Past the red!',
 'b17':'Hey!',
}
C={
 'c1':"We're in free fall!",
 'c2':'With the whole world spinning under us!',
 'c3':'Can you feel that?',
 'c4':"There's a second when the wheels let go!",
 'c5':'Hold your breath now!',
 'c6':'As the ocean opens up for us!',
 'c7':"We're in free fall!",
 'c8':'And I never wanna take it slow!',
 'c9':'On a bridge above the water.',
 'c10':'Yellow lights begin to run.',
 'c11':'For a moment we are weightless.',
 'c12':'Two more shadows in the sun.',
 'c13':'Gravity!',
 'c14':"You can't hold me!",
 'c15':'Here we go!',
 'c16':'Oh!',
}
if __name__=='__main__':
    record('lj',A)
    record('john',B)
    record('cori-high',C)

