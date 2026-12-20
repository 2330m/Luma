import cairocffi as cairo, math, sys
def draw(S, out):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); c = cairo.Context(s)
    k = S/140.0; c.scale(k, k); cx, cy, R = 70, 72, 50
    a0, a1 = math.radians(135), math.radians(405)        # 270 deg gauge sweep
    lit = math.radians(135 + 270*0.78)
    # dim track
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.set_source_rgba(1,1,1,0.13); c.set_line_width(9); c.arc(cx,cy,R,a0,a1); c.stroke()
    # glow under lit arc
    for w,al in ((22,0.07),(16,0.12),(12,0.18)):
        c.set_source_rgba(0.35,0.75,1,al); c.set_line_width(w); c.arc(cx,cy,R,a0,lit); c.stroke()
    g = cairo.LinearGradient(cx-R, cy+R, cx+R, cy-R)
    g.add_color_stop_rgb(0,0.18,0.95,0.95); g.add_color_stop_rgb(0.55,0.35,0.6,1); g.add_color_stop_rgb(1,0.75,0.45,1)
    c.set_source(g); c.set_line_width(9); c.arc(cx,cy,R,a0,lit); c.stroke()
    # light point at the needle tip
    px, py = cx+R*math.cos(lit), cy+R*math.sin(lit)
    rg = cairo.RadialGradient(px,py,0,px,py,16)
    rg.add_color_stop_rgba(0,1,1,1,1); rg.add_color_stop_rgba(0.3,0.85,0.8,1,0.7); rg.add_color_stop_rgba(1,0.6,0.5,1,0)
    c.set_source(rg); c.arc(px,py,16,0,2*math.pi); c.fill()
    c.set_source_rgb(1,1,1); c.arc(px,py,4.2,0,2*math.pi); c.fill()
    # center 4-point star with glow
    rg = cairo.RadialGradient(cx,cy,0,cx,cy,26)
    rg.add_color_stop_rgba(0,0.7,0.85,1,0.55); rg.add_color_stop_rgba(1,0.4,0.5,1,0)
    c.set_source(rg); c.arc(cx,cy,26,0,2*math.pi); c.fill()
    def star(x,y,r,t):
        c.move_to(x,y-r)
        for i in range(4):
            a = -math.pi/2 + i*math.pi/2
            b = a + math.pi/4; n = a + math.pi/2
            c.curve_to(x+t*math.cos(b),y+t*math.sin(b), x+t*math.cos(b),y+t*math.sin(b), x+r*math.cos(n),y+r*math.sin(n))
        c.close_path()
    g2 = cairo.LinearGradient(cx,cy-22,cx,cy+22); g2.add_color_stop_rgb(0,1,1,1); g2.add_color_stop_rgb(1,0.75,0.85,1)
    c.set_source(g2); star(cx,cy,22,3.2); c.fill()
    # tiny stars / dew dots
    for x,y,r,a in ((102,30,1.8,0.9),(35,40,1.3,0.7),(110,100,1.2,0.6),(28,104,1.5,0.75),(88,52,1.0,0.6)):
        c.set_source_rgba(0.85,0.9,1,a); c.arc(x,y,r,0,2*math.pi); c.fill()
    s.write_to_png(out)
draw(140, sys.argv[1]); draw(512, sys.argv[2])
