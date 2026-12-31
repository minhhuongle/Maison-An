export function graphicsChunk(id: string) {
  if (id.includes('/node_modules/recharts/')) return 'charts';
  if (id.includes('/node_modules/framer-motion/') || id.includes('/node_modules/motion-')) return 'motion';
  if (id.includes('/node_modules/three/build/three.core')) return 'three-core';
  if (id.includes('/node_modules/three/')) return 'three-renderer';
  if (id.includes('/node_modules/@react-three/') || id.includes('/node_modules/three-stdlib/')) return 'three-react';
}

