from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:100],s.count(a))
 s=s.replace(a,b)
# The original nearest point can jump tangentially up to 200mm onto another
# panel. Use the same lateral line at the actual outline coordinate instead.
rep('''const p=positions[i],nearest=host.body.bvh.closestPointToPoint(p,{},0,.17);
  return nearest?.point||p.clone().add(hA(-side*.006,0,0))''','''const p=positions[i],x=host.sample(side>0?"R":"L",p.y,p.z);
  return p.clone().setX(side*(x!=null&&Math.abs(x-Math.abs(p.x))<.16?Math.min(Math.abs(p.x)-.004,x-.002):Math.abs(p.x)-.006))''')
rep('geometry.userData={shoulder:shoulder.map(r=>r.map(i=>remap.get(i))),archRingVertices:', 'geometry.userData={skinGrid:grid.map(r=>r.map(i=>remap.get(i)??-1)),shoulder:shoulder.map(r=>r.map(i=>remap.get(i))),archRingVertices:')
# Replace closest point relocation, tangential reparameterization and subdivision
# with a fixed-plane retained surface query; retain user-authored y/z exactly.
a=s.index('      let smoothed = edge.map((j) => original(j));',s.index('function seatFenders'))
b=s.index('      const pointAt = (i)',a)
s=s[:a]+'''      const ray=new Pz,outer=side>0?car.max.x+.5:car.min.x-.5;
      const lateral=p=>{
        ray.origin.set(outer,p.y,p.z);ray.direction.set(-side,0,0);
        const hit=surface.bvh.raycastFirst(ray,mQ,0,car.W+2);
        if(!hit||side*hit.point.x<car.bodyW*.24||Math.abs(hit.point.x-p.x)>.16)return null;
        return hit.point;
      };
      const visible=edge.map(original),measured=visible.map(lateral);
      // The visible mounting edge must not be buried in stock paint. Adjust
      // the lateral coordinate only, fading the change across the nearby skin.
      // No tangential projection, nearest-point walk or detached seat spikes.
      const skin=g.userData.skinGrid||[],n=visible.length;
      let correction=visible.map((p,i)=>measured[i]?side*(measured[i].x-p.x)+.0025:0);
      // On an unsupported span keep the shape; report the real missing seat.
      const shiftPair=(i,dx)=>{if(i==null||i<0||!dx)return;for(const j of [i,i+outerCount]){const p=original(j);pos.setXYZ(j,p.x+side*dx,p.y,p.z)}};
      if(!moved){
        const seen=new Set();
        for(let r=skin.length-1;r>=0;r--){
          const v=r/Math.max(1,skin.length-1),fade=tC((v-.72)/.28);
          if(fade<=0)break;
          for(let i=0;i<n;i++){const j=skin[r][i];if(j<0||seen.has(j))continue;seen.add(j);
            const p=original(j),hit=lateral(p);
            const need=hit?side*(hit.x-p.x)+.0025:0;
            let dx=correction[i]*fade;
            if(hit&&v>.76)dx=Math.max(dx,need*tC((v-.76)/.24));
            if(r===skin.length-1&&measured[i])dx=correction[i];
            shiftPair(j,dx);
          }
        }
        for(let i=0;i<n;i++){
          const start=original(edge[i]),hit=lateral(start),target=start.clone();
          target.x=side*(hit?Math.min(side*start.x-.003,side*hit.x-.00065):side*start.x-.006);
          for(let k=1;k<shoulder.length;k++){
            const j=shoulder[k][i],f=k/(shoulder.length-1),p=start.clone().lerp(target,f),old=original(j),delta=p.clone().sub(old);
            for(const index of [j,j+outerCount]){const q=original(index).add(delta);pos.setXYZ(index,q.x,q.y,q.z)}
          }
        }
      }
      const origTriangles=g.index.count/3;
      const path=last.map((index,i)=>({index,skin:original(edge[i])}));
'''+s[b:]
# Existing audit still reports real unsupported locations. Do not retain floating
# balls of OEM exterior around the shoulder: the actual inner wheelhouse seat
# remains protected; the shoulder is solved against the retained skin after trim.
rep('for(const ring of [insideRing,shell.userData.shoulder.at(-1)])','for(const ring of [insideRing])')
# correct obsolete comment
rep('The protected margin is 14 mm either side of each seat segment.', 'Only the inner wheelhouse landing is protected; the visible attachment is fitted after cuts.')
p.write_text(s)
