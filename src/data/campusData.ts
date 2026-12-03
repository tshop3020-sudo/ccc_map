export type LandmarkCategory = 'all' | 'academic' | 'sports' | 'entrance';

export interface CampusLandmark {
  id: string;
  name: string;
  shortName: string;
  zone: 'โซนกลาง' | 'โซนซ้าย' | 'โซนขวา' | 'ทางเข้าและถนน';
  category: Exclude<LandmarkCategory, 'all'>;
  description: string;
  floors?: string;
  roofColorHex: string;
  /** World-space position of the label anchor */
  labelPos: [number, number, number];
  /** Camera destination when focused */
  cameraPos: [number, number, number];
  /** OrbitControls target when focused */
  targetPos: [number, number, number];
}

export const OVERVIEW_CAMERA = {
  position: [68, 42, 52] as [number, number, number],
  target: [24, 1, -2] as [number, number, number],
};

export const CAMPUS_LANDMARKS: CampusLandmark[] = [
  {
    id: 'chanthra',
    name: 'อาคารจันทร (อาคารเรียนหลัก 3 ชั้น)',
    shortName: 'อาคารจันทร',
    zone: 'โซนกลาง',
    category: 'academic',
    floors: '3 ชั้น · หลังคาสีฟ้า',
    roofColorHex: '#2563eb',
    description:
      'อาคารเรียนหลัก 3 ชั้นหลังคาสีฟ้าโดดเด่นเป็นแกนกลางของสถาบัน พร้อมระเบียงทางเดินเชื่อมต่อกับลานเสาธงและกลุ่มอาคารฝั่งตะวันออก',
    labelPos: [2, 13.5, -2],
    cameraPos: [28, 22, 24],
    targetPos: [2, 4, -2],
  },
  {
    id: 'flagpole',
    name: 'เสาธงชาติไทยและศาลาพิธี',
    shortName: 'เสาธงชาติ',
    zone: 'โซนกลาง',
    category: 'sports',
    floors: 'เสาธงสูง 16 เมตร · ข้างศาลา',
    roofColorHex: '#334155',
    description:
      'เสาธงชาติไทยและศาลาพิธีประจำโรงเรียน ตั้งอยู่ติดด้านหน้าโดมสนามกีฬาอเนกประสงค์',
    labelPos: [21.2, 16.2, 8.2],
    cameraPos: [36, 15, 25],
    targetPos: [23, 6, 8.2],
  },
  {
    id: 'right_field',
    name: 'โดมสนามกีฬาอเนกประสงค์',
    shortName: 'โดมสนามกีฬา',
    zone: 'โซนกลาง',
    category: 'sports',
    floors: 'หลังคาโดมโค้ง · ลานกีฬาในร่ม',
    roofColorHex: '#0284c7',
    description:
      'สนามกีฬาในร่มมีหลังคาโดมโค้งคลุมทั้งสนาม พร้อมระบบไฟส่องสว่างสำหรับกิจกรรมกีฬาและงานพิธีของสถาบัน',
    labelPos: [25, 11.4, -2],
    cameraPos: [44, 18, 18],
    targetPos: [25, 3, -2],
  },
  {
    id: 'admin',
    name: 'อาคารอำนวยการ (สำนักงานใหญ่)',
    shortName: 'อาคารอำนวยการ',
    zone: 'โซนซ้าย',
    category: 'academic',
    floors: '2 ชั้น · หลังคาสีเหลืองทอง',
    roofColorHex: '#f59e0b',
    description:
      'ศูนย์บริหารงานทั่วไป ห้องผู้บริหาร งานทะเบียน และฝ่ายต้อนรับผู้มาติดต่อ ตั้งอยู่ด้านซ้ายถัดจากทางเข้าประตูหน้า',
    labelPos: [35, 11, 18],
    cameraPos: [48, 17, 36],
    targetPos: [35, 3, 18],
  },
  {
    id: 'edtech',
    name: 'อาคาร ED-TECH',
    shortName: 'อาคาร ED-TECH',
    zone: 'โซนซ้าย',
    category: 'academic',
    floors: '2 ชั้น · หลังคาสีส้มอิฐ',
    roofColorHex: '#ea580c',
    description:
      'อาคารเทคโนโลยีการศึกษา ห้องปฏิบัติการคอมพิวเตอร์ และศูนย์การเรียนรู้สื่อดิจิทัล อยู่ถัดจากอาคารอำนวยการ',
    labelPos: [17, 11, 18],
    cameraPos: [17, 16, 36],
    targetPos: [17, 3, 18],
  },
  {
    id: 'morakot',
    name: 'อาคารมรกต',
    shortName: 'อาคารมรกต',
    zone: 'โซนขวา',
    category: 'academic',
    floors: '3 ชั้น · หลังคาสีแดง',
    roofColorHex: '#dc2626',
    description:
      'อาคารเรียน 3 ชั้นหลังคาสีแดงสด ตั้งอยู่โซนขวาตอนบน หน้าอาคารมีสนามกีฬาและต้นไม้ร่มรื่น',
    labelPos: [23, 13.5, -17],
    cameraPos: [32, 22, 6],
    targetPos: [23, 4, -17],
  },
  {
    id: 'canteen',
    name: 'อาคารโรงอาหาร',
    shortName: 'โรงอาหาร',
    zone: 'โซนขวา',
    category: 'academic',
    floors: '2 ชั้น · หลังคาสีเขียวตอง',
    roofColorHex: '#84cc16',
    description:
      'ศูนย์อาหารและพื้นที่พักผ่อนรับประทานอาหารของนักศึกษา โล่งโปร่งสบาย อยู่ด้านหลังอาคารมรกต',
    labelPos: [23, 11, -28],
    cameraPos: [40, 19, -10],
    targetPos: [23, 3, -28],
  },
  {
    id: 'somboon',
    name: 'อาคารสมบูรณ์',
    shortName: 'อาคารสมบูรณ์',
    zone: 'โซนขวา',
    category: 'academic',
    floors: '2 ชั้น · หลังคาสีเหลืองอำพัน',
    roofColorHex: '#eab308',
    description:
      'อาคารเรียนและห้องปฏิบัติการด้านพาณิชยกรรม ตั้งอยู่ฝั่งตะวันออกติดแนวรั้วถนนซุปเปอร์',
    labelPos: [42, 11, -17],
    cameraPos: [56, 18, -3],
    targetPos: [42, 3, -17],
  },
  {
    id: 'main_gate',
    name: 'ประตูหน้า & ป้ายวิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่',
    shortName: 'ประตูหน้า',
    zone: 'ทางเข้าและถนน',
    category: 'entrance',
    floors: 'ทางเข้าหลัก · ถนนซุปเปอร์',
    roofColorHex: '#f97316',
    description:
      'ทางเข้าหลักของวิทยาลัยเชื่อมต่อจากถนนซุปเปอร์ มีป้อมยามหลังคาสีส้มและป้ายชื่อ "วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่" ที่สว่างไสวในยามค่ำคืน',
    labelPos: [52, 8.5, 13.5],
    cameraPos: [72, 14, 24],
    targetPos: [50, 2.5, 14],
  },
  {
    id: 'superhighway',
    name: 'ถนนซุปเปอร์และแนวรั้วสถาบัน',
    shortName: 'ถนนซุปเปอร์',
    zone: 'ทางเข้าและถนน',
    category: 'entrance',
    floors: 'ถนนสายหลัก 4 ช่องจราจร',
    roofColorHex: '#475569',
    description:
      'ถนนสายหลักด้านหน้าสถาบันพร้อมแนวคลองระบายน้ำสีฟ้า เสาไฟถนน และกำแพงรั้วรอบบริเวณโรงเรียน',
    labelPos: [62, 5.5, -4],
    cameraPos: [82, 24, 26],
    targetPos: [55, 0, 2],
  },
];
