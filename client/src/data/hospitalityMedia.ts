export interface HospitalityImage {
  url: string;
  localPath: string;
  source: string;
  credit: string;
  alt: string;
  position: string;
}

// Ảnh Unsplash minh họa cho các cơ sở và hạng phòng trong bộ dữ liệu Maison An.
const photos = {
  aureliaSaigonHero: {
    url: '/hospitality/aurelia-saigon-hero.jpg', localPath: 'hospitality/aurelia-saigon-hero.jpg',
    source: 'https://unsplash.com/photos/d_qcnd3CB20', credit: 'Albert Stoynov · bản chỉnh ảnh cho Aurelia',
    alt: 'Lối vào khách sạn ánh vàng về đêm', position: '50% 68%',
  },
  aureliaAfternoonTea: {
    url: '/hospitality/aurelia-afternoon-tea.jpg', localPath: 'hospitality/aurelia-afternoon-tea.jpg',
    source: '/hospitality/aurelia-afternoon-tea.jpg', credit: 'Aurelia · hình minh họa',
    alt: 'Trà chiều với khay bánh ba tầng và bộ ấm chén sứ', position: '50% 50%',
  },
  saigon: {
    url: 'https://images.unsplash.com/photo-1761778364718-a19ee94c1209?fit=crop&w=1100&h=660&fm=webp&q=82',
    localPath: 'hospitality/saigon.webp', source: 'https://unsplash.com/photos/d_qcnd3CB20', credit: 'Albert Stoynov',
    alt: 'Lối vào khách sạn đô thị với đèn ấm về đêm', position: '50% 88%',
  },
  hanoi: {
    url: 'https://images.unsplash.com/photo-1791273624377-76e93edc2af9?fit=crop&w=1100&h=660&fm=webp&q=82',
    localPath: 'hospitality/hanoi.webp', source: 'https://unsplash.com/photos/8Kd4Ig22QWM', credit: 'Vi Tran',
    alt: 'Mặt tiền phong cách tân cổ điển với ban công sắt', position: '50% 49%',
  },
  phuQuoc: {
    url: 'https://images.unsplash.com/photo-1776761731034-248be1b3184d?fit=crop&w=1100&h=660&fm=webp&q=82',
    localPath: 'hospitality/phuQuoc.webp', source: 'https://unsplash.com/photos/bVNB68XJwqk', credit: 'Antonio Araujo',
    alt: 'Hồ bơi và hàng cọ bên bờ biển nhiệt đới', position: '50% 58%',
  },
  deluxeCityView: {
    url: 'https://images.unsplash.com/photo-1755613708939-d572099433ab?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/deluxeCityView.webp', source: 'https://unsplash.com/photos/pRAs34PRUuU', credit: 'Sung Jin Cho',
    alt: 'Phòng Deluxe có cửa sổ nhìn ra thành phố', position: '56% 55%',
  },
  premierOceanSuite: {
    url: 'https://images.unsplash.com/photo-1718942899965-4fc10607d805?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/premierOceanSuite.webp', source: 'https://unsplash.com/photos/AMDFVRlTlAU', credit: 'Michael Lock',
    alt: 'Suite có cửa kính rộng nhìn ra bãi biển', position: '53% 54%',
  },
  presidentialPoolVilla: {
    url: 'https://images.unsplash.com/photo-1777919541982-dcb34c146a2d?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/presidentialPoolVilla.webp', source: 'https://unsplash.com/photos/S5vNFHAHdtI', credit: 'Ben Koorengevel',
    alt: 'Biệt thự hiện đại và hồ bơi vô cực giữa hàng cọ', position: '50% 52%',
  },
  executiveKing: {
    url: 'https://images.unsplash.com/photo-1793891546293-85829f12adb6?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/executiveKing.webp', source: 'https://unsplash.com/photos/i3tnvbOD0R8', credit: 'Alef Morais',
    alt: 'Phòng Executive với giường lớn và đầu giường gỗ', position: '50% 60%',
  },
  spa: {
    url: 'https://images.unsplash.com/photo-1600334089648-b0d9d3028eb2?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/spa.webp', source: 'https://unsplash.com/photos/ZbzYDboN7fg', credit: 'engin akyurt',
    alt: 'Trải nghiệm massage đá nóng tại spa', position: '50% 55%',
  },
  fineDining: {
    url: 'https://images.unsplash.com/photo-1774509619298-5ee42287b75b?fit=crop&w=640&h=420&fm=webp&q=82',
    localPath: 'hospitality/fineDining.webp', source: 'https://unsplash.com/photos/KfuBPFru1CQ', credit: 'Max Griss',
    alt: 'Bàn tiệc tối hai người với rượu vang và ánh nến', position: '50% 58%',
  },
} satisfies Record<string, HospitalityImage>;

const roomTypes = {
  deluxeCityView: { name: 'Deluxe City View', image: photos.deluxeCityView },
  premierOceanSuite: { name: 'Premier Ocean Suite', image: photos.premierOceanSuite },
  presidentialPoolVilla: { name: 'Presidential Pool Villa', image: photos.presidentialPoolVilla },
  executiveKing: { name: 'Executive King', image: photos.executiveKing },
};

interface PropertyMedia {
  name: string;
  category: string;
  image: HospitalityImage;
  roomType: { name: string; image: HospitalityImage };
}

export const hospitalityMedia = {
  properties: {
    LGS: { name: 'Aurelia Grand Saigon', category: 'Khách sạn đô thị 5 sao', image: photos.saigon, roomType: roomTypes.executiveKing },
    LGH: { name: 'Aurelia Heritage Hanoi', category: 'Khách sạn boutique', image: photos.hanoi, roomType: roomTypes.deluxeCityView },
    LPQ: { name: 'Aurelia Bay Resort Phú Quốc', category: 'Khu nghỉ dưỡng biển', image: photos.phuQuoc, roomType: roomTypes.presidentialPoolVilla },
  } as Partial<Record<string, PropertyMedia>>,
  roomTypes,
  experiences: { spa: photos.spa, fineDining: photos.fineDining, afternoonTea: photos.aureliaAfternoonTea },
  aureliaSaigon: { hero: photos.aureliaSaigonHero, afternoonTea: photos.aureliaAfternoonTea },
};

const roomById: Partial<Record<string, HospitalityImage>> = {
  'rt-lgs-dlx': photos.deluxeCityView,
  'rt-lgs-ste': photos.executiveKing,
  'rt-lgs-pht': photos.executiveKing,
  'rt-lgh-dlx': photos.deluxeCityView,
  'rt-lgh-ste': photos.executiveKing,
  'rt-lpq-lag': photos.premierOceanSuite,
  'rt-lpq-vil': photos.presidentialPoolVilla,
};

export function propertyDisplayName(code: string, fallback: string) {
  return hospitalityMedia.properties[code]?.name ?? fallback;
}

export function roomImage(roomTypeId: string, roomTypeName: string, category = '') {
  if (roomById[roomTypeId]) return roomById[roomTypeId];
  const description = `${roomTypeName} ${category}`;
  if (/villa|pool/i.test(description)) return photos.presidentialPoolVilla;
  if (/ocean|lagoon|seaview|sea view/i.test(description)) return photos.premierOceanSuite;
  if (/executive|king|suite|penthouse/i.test(description)) return photos.executiveKing;
  return photos.deluxeCityView;
}

