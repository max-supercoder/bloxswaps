interface ClientData {
  variant: string;
  color: string;
  item: Item;
}

export interface Item {
  title: string;
  type: string;
  price: number;
  image: string;
  quantity: number;
  rarity: string;
}
export const data: ClientData[] = [
  {
    variant: 'yellow',
    color: '#E5C800',
    item: {
      title: 'Icebreaker',
      type: 'Knife',
      price: 2.25,
      image: '/images/knife.png',
      quantity: 87,
      rarity: 'Godly',
    },
  },
  {
    variant: 'red',
    color: '#D70308',
    item: {
      title: 'Elderwood Scythe',
      type: 'Knife',
      price: 3.5,
      image: '/images/knife.png',
      quantity: 34,
      rarity: 'Ancient',
    },
  },
  {
    variant: 'purple',
    color: '#7F41EB',
    item: {
      title: 'Chroma Darkbringer',
      type: 'Knife',
      price: 4.75,
      image: '/images/knife.png',
      quantity: 92,
      rarity: 'Legendary',
    },
  },
  {
    variant: 'orange',
    color: '#F09535',
    item: {
      title: 'Frostbite',
      type: 'Gun',
      price: 1.75,
      image: '/images/knife.png',
      quantity: 15,
      rarity: 'Rare',
    },
  },
  {
    variant: 'multi-color',
    color:
      'linear-gradient(-60deg, #0F121C00 0%, #D900001A 100%, #E0DA321A 100%, #01D8031A 100%, #00D0DA1A 100%, #3E0FD61A 100%, #DC06E01A 100%, #0F121C001A 100%, #0F121C00 0%)',
    item: {
      title: 'Bioblade',
      type: 'Knife',
      price: 0.75,
      image: '/images/knife.png',
      quantity: 73,
      rarity: 'Common',
    },
  },
  {
    variant: 'pink',
    color: '#FE02D3',
    item: {
      title: 'Eternal IV',
      type: 'Knife',
      price: 5.25,
      image: '/images/knife.png',
      quantity: 45,
      rarity: 'Godly',
    },
  },
  {
    variant: 'green',
    color: '#00CB00',
    item: {
      title: 'Batwing',
      type: 'Knife',
      price: 3.25,
      image: '/images/knife.png',
      quantity: 28,
      rarity: 'Ancient',
    },
  },
  {
    variant: 'aqua',
    color: '#75FBFC',
    item: {
      title: 'Luger',
      type: 'Gun',
      price: 2.0,
      image: '/images/knife.png',
      quantity: 96,
      rarity: 'Legendary',
    },
  },
  {
    variant: 'gray',
    color: '#878787',
    item: {
      title: 'Deathshard',
      type: 'Knife',
      price: 1.5,
      image: '/images/knife.png',
      quantity: 61,
      rarity: 'Rare',
    },
  },
  {
    variant: 'yellow',
    color: '#E5C800',
    item: {
      title: 'Prismatic',
      type: 'Knife',
      price: 0.5,
      image: '/images/knife.png',
      quantity: 83,
      rarity: 'Common',
    },
  },
  {
    variant: 'red',
    color: '#D70308',
    item: {
      title: 'Chroma Laser',
      type: 'Gun',
      price: 4.25,
      image: '/images/knife.png',
      quantity: 12,
      rarity: 'Godly',
    },
  },
  {
    variant: 'purple',
    color: '#7F41EB',
    item: {
      title: 'Log Chopper',
      type: 'Knife',
      price: 3.75,
      image: '/images/knife.png',
      quantity: 67,
      rarity: 'Ancient',
    },
  },
  {
    variant: 'orange',
    color: '#F09535',
    item: {
      title: 'Tides',
      type: 'Knife',
      price: 2.5,
      image: '/images/knife.png',
      quantity: 39,
      rarity: 'Legendary',
    },
  },
  {
    variant: 'multi-color',
    color:
      'linear-gradient(0deg, rgba(15, 18, 28, 0.00) 8.05%, #D90000 24.95%, #E0DA32 35.74%, #01D803 44.55%, #00D0DA 54.2%, #3E0FD6 66.36%, #DC06E0 74.81%, rgba(15, 18, 28, 0.00) 91.95%)',
    item: {
      title: 'Shark',
      type: 'Gun',
      price: 1.25,
      image: '/images/knife.png',
      quantity: 54,
      rarity: 'Rare',
    },
  },
  {
    variant: 'pink',
    color: '#FE02D3',
    item: {
      title: 'Seer',
      type: 'Knife',
      price: 0.25,
      image: '/images/knife.png',
      quantity: 91,
      rarity: 'Common',
    },
  },
  {
    variant: 'green',
    color: '#00CB00',
    item: {
      title: 'Chroma Gemstone',
      type: 'Gun',
      price: 4.5,
      image: '/images/knife.png',
      quantity: 23,
      rarity: 'Godly',
    },
  },
  {
    variant: 'aqua',
    color: '#75FBFC',
    item: {
      title: 'Hallowscythe',
      type: 'Knife',
      price: 3.0,
      image: '/images/knife.png',
      quantity: 76,
      rarity: 'Ancient',
    },
  },
  {
    variant: 'gray',
    color: '#878787',
    item: {
      title: 'Heat',
      type: 'Gun',
      price: 2.75,
      image: '/images/knife.png',
      quantity: 48,
      rarity: 'Legendary',
    },
  },
];
