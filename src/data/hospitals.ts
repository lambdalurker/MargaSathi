// Hospitals in Kathmandu with their coordinates
export interface Hospital {
  name: string;
  lat: number;
  lng: number;
  type: 'government' | 'private' | 'clinic';
}

export const KATHMANDU_HOSPITALS: Hospital[] = [
  // Major Government Hospitals
  {
    name: "Bir Hospital",
    lat: 27.7056,
    lng: 85.3134,
    type: "government"
  },
  {
    name: "Tribhuvan University Teaching Hospital (TUTH)",
    lat: 27.7346,
    lng: 85.3308,
    type: "government"
  },
  {
    name: "Patan Hospital",
    lat: 27.6685,
    lng: 85.3206,
    type: "government"
  },
  {
    name: "Shukraraj Tropical & Infectious Disease Hospital",
    lat: 27.6970,
    lng: 85.3045,
    type: "government"
  },
  
  // Major Private Hospitals
  {
    name: "Norvic International Hospital",
    lat: 27.6931,
    lng: 85.3197,
    type: "private"
  },
  {
    name: "Nepal Mediciti Hospital",
    lat: 27.6537,
    lng: 85.3023,
    type: "private"
  },
  {
    name: "Grande International Hospital",
    lat: 27.7533,
    lng: 85.3194,
    type: "private"
  },
  {
    name: "Vayodha Hospitals",
    lat: 27.6895,
    lng: 85.2922,
    type: "private"
  },
  {
    name: "HAMS Hospital",
    lat: 27.7380,
    lng: 85.3370,
    type: "private"
  },
  {
    name: "B&B Hospital",
    lat: 27.6631,
    lng: 85.3275,
    type: "private"
  },
  
  // Clinics & Smaller Hospitals
  {
    name: "Alka Hospital",
    lat: 27.6710,
    lng: 85.3175,
    type: "private"
  },
  {
    name: "Nidan Hospital",
    lat: 27.6720,
    lng: 85.3180,
    type: "private"
  },
  {
    name: "KIST Medical College",
    lat: 27.6640,
    lng: 85.3360,
    type: "private"
  },
  {
    name: "Kathmandu Model Hospital",
    lat: 27.7061,
    lng: 85.3155,
    type: "private"
  },
  {
    name: "Sumeru Hospital",
    lat: 27.6433,
    lng: 85.3265,
    type: "private"
  },
  {
    name: "Chirayu National Hospital",
    lat: 27.7323,
    lng: 85.3204,
    type: "private"
  }
];
