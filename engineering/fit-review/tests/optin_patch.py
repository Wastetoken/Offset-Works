from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text()
def rep(a,b):
 global s
 assert s.count(a)==1,(a[:160],s.count(a))
 s=s.replace(a,b,1)
rep('V33 · AERO SERIES','V34 · REVIEW')
rep('if(A.canards?.editor?.active){Q.canards=JSON.parse(JSON.stringify(A.canards));Q.enabled.canards=A.enabled.canards}return P==="Attack Aero"&&(Q.enabled.canards=true,Q.skirts.winglets=true),','if(A.canards?.editor?.active){Q.canards=JSON.parse(JSON.stringify(A.canards))}Q.enabled.canards=false;Q.canards.rear=false;return P==="Attack Aero"&&(Q.skirts.winglets=true),')
rep(''' if(!p.editor)p.editor=v32CleanEditor({active:true,mirror:true},p);
 p.editor.active=true;
 IQ.enabled.canards=true;v32SyncMirror();UB();Jl();mC();''',''' if(!p.editor){p.editor=v32CleanEditor({active:true,mirror:true},p);if(!IQ.enabled.canards)for(const side of ["L","R"])p.editor[side].forEach(b=>b.enabled=false)}
 p.editor.active=true;
 v32SyncMirror();UB();mC();pP=true;''')
rep("function v32OpenCanard(){GD='shape';OP='canards';vE();v32Start();}","function v32OpenCanard(){GD='shape';OP='canards';vE();mC();pP=true;}")
rep('DA(\'v32Enabled\').onchange=ev=>{b.enabled=ev.target.checked;if(b.enabled)IQ.enabled.canards=true;v32NeedUpdate(true);mC()};','DA(\'v32Enabled\').onchange=ev=>{b.enabled=ev.target.checked;v32SyncMirror();IQ.enabled.canards=!!IQ.canards.rear||["L","R"].some(side=>IQ.canards.editor[side].some(d=>d.enabled));v32NeedUpdate(true);mC()};')
# Explicit start button remains opt-in authoring only. When a user switches
# kits, preserve their saved curve data but let them deliberately install.
rep("if(A.canards?.editor?.active){Q.canards=JSON.parse(JSON.stringify(A.canards))}Q.enabled.canards=false;","if(A.canards?.editor?.active){Q.canards=JSON.parse(JSON.stringify(A.canards));for(const side of ['L','R'])Q.canards.editor[side].forEach(b=>b.enabled=false)}Q.enabled.canards=false;")
# Clear per-blade installed flags on explicit 'Off'; ensure the custom
# family cannot respawn merely by entering editor or switching kits.
rep('if(IQ.canards.editor?.active&&n){for(const s of ["L","R"])IQ.canards.editor[s].forEach((d,i)=>d.enabled=i<n)}','if(IQ.canards.editor?.active){for(const s of ["L","R"])IQ.canards.editor[s].forEach((d,i)=>d.enabled=i<n)}if(!n)IQ.canards.rear=false;')
rep('Start with a clean plate or the supplied modeled donor geometry. Edit the mounting line and the outer edge directly on the vehicle, or use millimeter controls.','Start with a clean plate or the supplied modeled donor geometry. Nothing is installed until you enable a blade.')
p.write_text(s)
