// Origin and local azimuthal coordinates from Aurelia_10km / Moc_dia_ly.csv.
// [label, east, south, radial distance, clockwise bearing from north]. Heights are illustrative.
export const landmarks = [
  ["Aurelia Grand Saigon",0,0,0,0],
  ["Thảo Cầm Viên",92.1,-1395.3,1398.3,4],
  ["Landmark 81",1970.9,-2163,2926.3,42],
  ["Cầu Rạch Chiếc",5802.7,-4155.6,7137.2,54],
  ["Cầu Phú Mỹ",4438.4,3368.4,5571.8,127],
  ["Cầu Ánh Sao",1599.5,5613.1,5836.6,164],
  ["Chợ Bình Tây",-5775.2,2883.3,6454.9,243],
  ["Công viên Đầm Sen",-7172.4,1033,7246.5,262],
  ["Sân bay Tân Sơn Nhất",-5679.6,-4806,7440.1,310],
  ["Nhà hát Thành phố",-72,-138.7,156.3,333],
  ["Trụ sở UBND TP.HCM",-325.7,-116.6,345.9,290],
  ["Nhà thờ Đức Bà",-514.9,-472.8,699,313],
  ["Bưu điện Trung tâm",-424.1,-503.7,658.5,320],
  ["Bến Bạch Đằng",330.9,19.6,331.4,93],
  ["Tháp Bitexco",61.5,417.7,422.2,172],
  ["Bảo tàng Mỹ thuật",-424.1,664.4,788.2,213],
  ["Chợ Bến Thành",-640.8,323.6,717.8,243]
] as const;
export const rings=[250,500,1000,2500,5000,10000];
export function districtCells(low:boolean) {
  const cells:{x:number;z:number;h:number;w:number;id:number}[]=[];
  // Deduplicate near rings and simplify distant sectors. Never jitter the reference points.
  let n=0;
  for(let r=90;r<=10000;r=r===10000?10001:Math.min(10000,r+(r<450?54:r<1600?155:r<4000?380:720))){
    const count=r<500?Math.floor(r*.21):low?120:360;
    for(let i=0;i<count;i++){
      const id=++n,theta=(i+.37*Math.sin(id*17.1))*Math.PI*2/count;
      const x=r*Math.sin(theta),z=-r*Math.cos(theta);
      if(Math.abs(x-495-143*Math.sin(z/710))<137 || landmarks.some(([,a,b])=>(x-a)**2+(z-b)**2<54**2))continue;
      const w=Math.min(120,r*Math.PI/count*1.14);
      cells.push({x,z,w,id,h:9+(id*163%41)+(id%13===0?49:0)});
    }
  }
  return cells;
}
