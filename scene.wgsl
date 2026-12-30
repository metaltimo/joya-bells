struct Pose { a:vec4f,b:vec4f }
@group(0) @binding(0) var<uniform> pose:Pose;
@group(0) @binding(1) var atlas:texture_2d<f32>;
@group(0) @binding(2) var sm:sampler;
struct Out { @builtin(position) pos:vec4f,@location(0) normal:vec3f,@location(1) uv:vec3f,@location(2) @interpolate(flat) mat:u32 }
fn rot(p:vec2f,s:f32)->vec2f{
 let c=sqrt(max(0.,1.-s*s));
 return vec2f(c*p.x-s*p.y,s*p.x+c*p.y);
}
@vertex fn vs(@location(0) point:vec4f,@location(1) norm:vec4f,@location(2) uv:vec4f)->Out{
 var p=point.xyz;
 var n=norm.xyz;
 let g=u32(point.w);
 let a=clamp(pose.a,vec4f(-1),vec4f(1));
 var screen:vec2f;
 var depth:f32;
 if pose.b.z>0.5 {
   let s=.204*a.y;
   let pivot=vec2f(0,190);
   if g==1u {
     let u=uv.w;
     let bow=1.04*a.z;
     let bend=.54*a.x-.12*a.z-s+bow;
     let t=s+u*(bend-u*bow);
     let mid=s+.5*u*(bend-.5*u*bow);
     let arc=250.*u;
     let start=pivot+rot(vec2f(0,-401),s);
     let dir=vec2f(s+u*(.5*bend-u*bow/3.),-(sqrt(1.-s*s)+4.*sqrt(1.-mid*mid)+sqrt(1.-t*t))/6.);
     p=vec3f(start+arc*dir+rot(vec2f(p.x,p.y+211.+arc),t),p.z);
     n=vec3f(rot(n.xy,t),n.z);
   }else if g!=2u {
     if g==3u {
       let x=90.*clamp(pose.b.x,-1.,1.);
       p+=vec3f(x,114.-sqrt(12996.-x*x)+60.*pose.b.y,0);
     }
     p=vec3f(pivot+rot(p.xy-pivot,s),p.z);
     n=vec3f(rot(n.xy,s),n.z);
   }
   screen=vec2f(250,176)+.76*vec2f(dot(p,vec3f(.9063,0,-.4226)),-dot(p,vec3f(.1984,.88295,.42549)));
   depth=dot(p,vec3f(.37315,-.46947,.80022))/2200.;
 }else{
   if g==0u {
     let pin=vec2f(0,1478);
     let tilt=.007*a.y*(1.-pow(max(a.x,0.),4.));
     p=vec3f(pin+rot(p.xy-pin,tilt),p.z);
     n=vec3f(rot(n.xy,tilt),n.z);
   }else if g<5u {
     let dx=select(-115.,-310.,a.x<0.)*a.x;
     let shift=vec2f(dx,1474.49-sqrt(1474.49*1474.49-dx*dx));
     if g==4u {
       let pin=vec2f(1965.88,229.50856);
       p=vec3f(pin+rot(p.xy-pin,-.25*a.z),p.z);
     }
     p+=vec3f(shift*select(1.,uv.w,g==2u||g==3u),0);
   }
   screen=vec2f(124,408)+.198*vec2f(dot(p,vec3f(.866,0,-.5)),-dot(p,vec3f(.06959,.99027,.12053)));
   depth=dot(p,vec3f(.49513,-.13917,.8576))/6100.;
 }
 return Out(vec4f(screen/vec2f(300,-251.5)+vec2f(-1,1),.5-depth,1),n,uv.xyz,u32(norm.w));
}
@fragment fn fs(v:Out)->@location(0) vec4f{
 let m=v.mat;
 let shrine=pose.b.z>.5;
 var cell=vec2f(0);
 var uv=v.uv.xy;
 if m>=4u && m!=7u {
   cell=select(vec2f(1,0),vec2f(0,1),m==5u);
   if m==8u||(!shrine&&m==6u){cell=vec2f(1);}
 }else{uv.x*=2.;}
 let tex=textureSampleLevel(atlas,sm,(cell+fract(uv))*.5,0.).rgb;
 let n=normalize(v.normal);
 let light=max(0.,dot(n,vec3f(-.63,.52,.57)));
 let spec=pow(max(0.,dot(n,normalize(vec3f(-.14,.19,.95)))),24.);
 var color=tex*(.52+.78*light);
 if m<4u {
   let sky=reflect(vec3f(-.45,.24,-.86),n).y;
   color=tex*select(vec3f(.91,1.,.94),vec3f(1.5,1.12,.68),shrine)*(.43+.68*light+.45*smoothstep(-.3,.6,sky));
   color+=vec3f(1,.82,.51)*(spec*.48+.24*exp(-abs(sky-.14)*9.)+.09*pose.a.w);
   if m==1u {color*=.42;}
 }
 return vec4f(color*clamp(v.uv.z,.18,1.),1);
}
