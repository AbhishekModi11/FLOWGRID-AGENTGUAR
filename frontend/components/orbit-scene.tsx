"use client";
import {Canvas,useFrame,useThree} from "@react-three/fiber";
import {Float} from "@react-three/drei";
import {useRef} from "react";
import type {Group,Mesh} from "three";
export type Point={x:number;y:number;color:string;size:number};
export default function OrbitScene({points,pulses,still}:{points:Point[];pulses:{id:string;type:string}[];still:boolean}){
 return <Canvas orthographic camera={{position:[0,0,14],zoom:75}} dpr={[1,1.25]} frameloop={still?"demand":"always"}
  gl={{antialias:false,powerPreference:"low-power",alpha:true}} aria-hidden="true">
  <ambientLight intensity={1.35}/><directionalLight position={[-4,7,8]} intensity={3.3} color="#fff8fd"/>
  <pointLight position={[4,-2,5]} intensity={18} color="#cfbdff"/>
  <OrbitalObjects points={points} pulses={pulses} still={still}/>
 </Canvas>;
}
function OrbitalObjects({points,pulses,still}:{points:Point[];pulses:{id:string;type:string}[];still:boolean}){
 const {width,height}=useThree(state=>state.viewport);
 const scale=Math.min(width/10,height/6);
 return <>
  {[1,1.32,1.64].map((ring,i)=><mesh key={ring} position={[0,0,-1-i*.12]} rotation={[0,0,-.27]} scale={[3.04*ring*scale,1.7*ring*scale,scale]}>
   <torusGeometry args={[1,.009,6,100]}/><meshBasicMaterial color={i===1?"#aeb6eb":"#ffffff"} transparent opacity={i===1?.54:.9}/>
  </mesh>)}
  <Float speed={still?0:1.1} floatIntensity={still?0:.13} rotationIntensity={0}>
   <mesh><sphereGeometry args={[1.08*scale,64,40]}/><meshPhysicalMaterial color="#b8abfe" roughness={.22} metalness={.1} clearcoat={1} emissive="#6958ea" emissiveIntensity={.19}/></mesh>
   <mesh position={[0,0,-.25]}><sphereGeometry args={[1.22*scale,48,32]}/><meshBasicMaterial color="#c9b6ff" transparent opacity={.22}/></mesh>
  </Float>
  {points.map((point,i)=><group key={point.color} position={[(point.x/100-.5)*width,(.5-point.y/100)*height,0]}>
   <Float speed={still?0:1+i*.13} floatIntensity={still?0:.2} rotationIntensity={0}>
    <mesh><sphereGeometry args={[point.size*scale,48,32]}/><meshPhysicalMaterial color={point.color} roughness={.29} clearcoat={.85} metalness={.04}/></mesh>
   </Float>
  </group>)}
  {!still&&pulses.map((pulse,i)=><Spark key={pulse.id} index={i} scale={scale} color={pulse.type==="tool.blocked"?"#f14e7c":pulse.type==="approval.observed"?"#edaa48":"#57b4ff"}/>)}
 </>;
}
function Spark({index,scale,color}:{index:number;scale:number;color:string}){
 const node=useRef<Group>(null);const mesh=useRef<Mesh>(null);const age=useRef(0);
 useFrame((_,dt)=>{
  age.current+=Math.min(dt,.1);if(!node.current||!mesh.current)return;
  const t=age.current;const a=t*1.6+index*.7;
  node.current.position.set(Math.cos(a)*scale*(1.1+t*.46),Math.sin(a)*scale*(.6+t*.27),.65);
  mesh.current.visible=t<4;mesh.current.scale.setScalar(Math.max(.001,1-t/4));
 });
 return <group ref={node}><mesh ref={mesh}><sphereGeometry args={[.09*scale,12,8]}/><meshBasicMaterial color={color}/></mesh></group>;
}
