import { Canvas, useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, type Group, type ShaderMaterial } from 'three';
const vertex = `uniform float uTime; uniform float uActive; varying vec3 vNormal; varying vec3 vPos;
void main(){ vNormal=normal; float w=sin(position.y*9.0+uTime)*sin(position.x*7.0-uTime*.7)*.018; vec3 p=position*(1.0+w*(1.0+uActive*2.0)); vPos=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`;
const fragment = `uniform float uTime; uniform vec3 uMint; uniform vec3 uPearl; uniform vec3 uInk; varying vec3 vNormal; varying vec3 vPos;
void main(){ float angle=atan(vPos.z,vPos.x); float band=sin(vPos.y*45.0+sin(angle*3.0+uTime*.3)*2.8); float fine=pow(max(0.,band),9.); float rim=pow(1.-abs(vNormal.z),2.); float pulse=sin(angle*5.+vPos.y*7.+uTime*.4)*.5+.5; vec3 color=mix(uInk,uMint,.25+fine*.42+rim*.25); color=mix(color,uPearl,fine*.65*pulse+rim*.15); gl_FragColor=vec4(color,1.); }`;
function Core({ active }: { active: boolean }) {
  const group = useRef<Group>(null), shader = useRef<ShaderMaterial>(null);
  const ready = useRef(false);
  const uniforms = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    return { uTime: { value: 0 }, uActive: { value: 0 }, uMint: { value: new Color(css.getPropertyValue('--orb-mint').trim()) }, uPearl: { value: new Color(css.getPropertyValue('--orb-pearl').trim()) }, uInk: { value: new Color(css.getPropertyValue('--orb-ink').trim()) } };
  }, []);
  useFrame(({ clock, gl }, delta) => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (shader.current) { uniforms.uTime.value = reduced ? 0 : clock.elapsedTime; uniforms.uActive.value = active ? 1 : 0; }
    if (group.current && !reduced) group.current.rotation.y += Math.min(delta, .05) * .09;
    if (!ready.current) { gl.domElement.parentElement?.setAttribute('data-scene-ready', 'true'); ready.current = true; }
  });
  return <group ref={group} rotation={[.1, 0, -.24]}>
    <mesh><sphereGeometry args={[1.25, 96, 96]} /><shaderMaterial ref={shader} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} /></mesh>
    <mesh rotation={[.2, 0, .12]}><sphereGeometry args={[1.265, 32, 24]} /><meshBasicMaterial color={uniforms.uMint.value} wireframe transparent opacity={.08} /></mesh>
  </group>;
}
export function Orb({ active }: { active: boolean }) {
  return <Canvas camera={{ position: [0, 0, 4.6], fov: 40 }} dpr={[1, 1.5]} gl={{ alpha: true, antialias: true }}><Core active={active} /></Canvas>;
}
