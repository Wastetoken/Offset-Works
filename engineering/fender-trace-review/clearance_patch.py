from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
a=s.index('        const seen=new Set();',s.index('function seatFenders'))
b=s.index('        for(let i=0;i<n;i++){\n          const start=original(edge[i])',a)
s=s[:a]+'''        const seen=new Set(),rows=skin.length;
        const probes=skin.map(row=>row.map(j=>j>=0?original(j):null));
        const need=probes.map(row=>row.map(p=>{const hit=p&&lateral(p);return hit?Math.max(0,side*(hit.x-p.x)+.0025):0}));
        // Solve a broad clearance envelope over the actual visible skin, not
        // individual dents at the ray samples. A Lipschitz max field propagates
        // intrusion over adjacent stations while leaving the authored edge exact.
        const envelope=need.map(row=>row.slice());
        for(let pass=0;pass<5;pass++){
          const prev=envelope.map(row=>row.slice());
          for(let r=0;r<rows-1;r++)for(let i=0;i<n;i++){
            const p=probes[r][i];if(!p)continue;
            for(const [dr,di] of [[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
              const q=probes[r+dr]?.[i+di];if(q)envelope[r][i]=Math.max(envelope[r][i],prev[r+dr][i+di]-.72*Math.hypot(q.y-p.y,q.z-p.z));
            }
          }
        }
        for(let r=rows-1;r>=0;r--){
          const v=r/Math.max(1,rows-1),fade=tC((v-.72)/.28);
          for(let i=0;i<n;i++){const j=skin[r][i];if(j<0||seen.has(j))continue;seen.add(j);
            let dx=Math.max(correction[i]*fade,envelope[r][i]);
            if(r===rows-1&&measured[i])dx=correction[i];
            shiftPair(j,dx);
          }
        }
'''+s[b:]
p.write_text(s)
