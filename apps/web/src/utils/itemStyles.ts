export interface ItemStyling {
  typeColor: string;
  glowColors: string[];
  gradient: string;
  borderColor: string;
  radialGradient: string;
  primaryColor: string;
  primaryBg: string;
}

export const getItemCardStylings = (rarity: string): ItemStyling => {
  switch (rarity) {
    case 'Unique':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#A57C00] via-[#D4AF37] via-[#CFB53B] via-[#9A7D0A] to-[#B8860B]',
        glowColors: [
          '#A57C0000',
          '#A57C00',
          '#D4AF37',
          '#B8860B',
          '#CFB53B',
          '#9A7D0A',
          '#A57C0000',
        ],
        gradient: 'bg-gradient-to-tr from-[#A57C0090] via-[#D4AF3750] via-[#B8860B30] to-[#0A0C14]',
        borderColor: 'border-[#A57C00]',
        radialGradient:
          'bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_40%,rgba(165,124,0,0.25)_100%)]',
        primaryColor: '#A57C00',
        primaryBg:
          'bg-[radial-gradient(circle,rgba(165,124,0,0.05)_0%,rgba(10,12,20,1)_30%,rgba(10,12,20,1)_60%,rgba(165,124,0,0.2)_100%)]',
      };
    case 'Chroma':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-red-600 via-red-500 to-red-700',
        glowColors: [
          '#D900008C',
          '#E0DA328C',
          '#01D8038C',
          '#00D0DA8C',
          '#3E0FD68C',
          '#DC06E08C',
          '#DC06E026',
        ],
        primaryColor: '#FE02D3',
        gradient: 'bg-gradient-to-tr from-[#D9000010] via-[#01D80310] to-[#3E0FD610]',
        borderColor: '',
        radialGradient:
          'bg-[radial-gradient(circle,rgba(254,2,211,0.1)_40%,rgba(15,18,28,0.5)_100%)]',
        primaryBg:
          'bg-[radial-gradient(circle,rgba(15,18,28,1)_0%,rgba(15,18,28,1)_50%,rgba(220,6,224,0.05)_100%)]',
      };
    case 'Godly':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#6a4aab] via-[#7952c2] to-[#5d4195]',
        glowColors: ['#5d3bb000', '#5d3bb0', '#5d3bb000'],
        gradient: 'bg-gradient-to-tr from-[#5d3bb090] via-[#5d3bb020] to-[#0a0c14]',
        borderColor: 'border-[#5d3bb0]',
        primaryColor: '',
        radialGradient:
          'bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(165,4,168,0.05)_100%)]',
        primaryBg:
          'bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(165,4,168,0.05)_100%)]',
      };
    case 'Ancient':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#8b1515] via-[#912626] to-[#912626]',
        glowColors: ['#99000000', '#990000', '#99000000'],
        gradient: 'bg-gradient-to-tr from-[#99000080] via-[#99000010] to-[#0A0C1450]',
        borderColor: 'border-[#990000]',
        radialGradient:
          'bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(153,0,0,0.05)_100%)]',
        primaryColor: '#990000',
        primaryBg:
          'bg-[radial-gradient(circle,rgba(10,12,20,1)_0%,rgba(10,12,20,1)_50%,rgba(153,0,0,0.05)_100%)]',
      };
    case 'Vintage':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#9B4BDF] via-[#7B2CBF] to-[#5C1E99]',
        glowColors: ['#7B2CBF00', '#7B2CBF', '#7B2CBF00'],
        gradient: 'bg-gradient-to-tr from-[#7B2CBF90] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#7B2CBF]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.purple.700/0.15),theme(colors.purple.950/0.05))]',
        primaryColor: '#7B2CBF',
        primaryBg:
          'bg-[radial-gradient(circle,theme(colors.purple.700/0.15),theme(colors.purple.950/0.05))]',
      };
    case 'Legendary':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#FFE45E] via-[#FFD700] to-[#FFC125]',
        glowColors: ['#FFD70000', '#FFD700', '#FFD70000'],
        gradient: 'bg-gradient-to-tr from-[#FFD70090] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#FFD700]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.yellow.400/0.15),theme(colors.yellow.900/0.05))]',
        primaryColor: '#FFD700',
        primaryBg:
          'bg-[radial-gradient(circle,theme(colors.yellow.400/0.15),theme(colors.yellow.900/0.05))]',
      };
    case 'Rare':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#6B8FFF] via-[#4169E1] to-[#2850B8]',
        glowColors: ['#4169E100', '#4169E1', '#4169E100'],
        gradient: 'bg-gradient-to-tr from-[#4169E190] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#4169E1]',
        radialGradient:
          'bg-[radial-gradient(circle,_theme(colors.sky.500/0.15),_theme(colors.sky.900/0.05))]',
        primaryColor: '#4169E1',
        primaryBg:
          'bg-[radial-gradient(circle,_theme(colors.sky.500/0.15),_theme(colors.sky.900/0.05))]',
      };
    case 'Uncommon':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#4AE54A] via-[#32CD32] to-[#2AB82A]',
        glowColors: ['#32CD3200', '#32CD32', '#32CD3200'],
        gradient: 'bg-gradient-to-tr from-[#32CD3290] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#32CD32]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.green.500/0.15),theme(colors.green.900/0.05))]',
        primaryColor: '#32CD32',
        primaryBg:
          'bg-[radial-gradient(circle,theme(colors.green.500/0.15),theme(colors.green.900/0.05))]',
      };
    case 'Common':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#A3A3A3] via-[#808080] to-[#666666]',
        glowColors: ['#80808000', '#808080', '#80808000'],
        gradient: 'bg-gradient-to-tr from-[#80808090] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#808080]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.gray.500/0.15),theme(colors.gray.900/0.05))]',
        primaryColor: '#808080',
        primaryBg:
          'bg-[radial-gradient(circle,theme(colors.gray.500/0.15),theme(colors.gray.900/0.05))]',
      };
    default:
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#BFBFBF] via-[#A9A9A9] to-[#8F8F8F]',
        glowColors: ['#0F121C00', '#A9A9A9', '#0F121C00'],
        gradient: 'bg-gradient-to-tr from-[#A9A9A9]/15 via-[#A9A9A9]/5 to-[#A9A9A9]/0',
        borderColor: 'border-[#A9A9A9]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.gray.400/0.15),theme(colors.gray.800/0.05))]',
        primaryColor: '#A9A9A9',
        primaryBg:
          'bg-[radial-gradient(circle,theme(colors.gray.400/0.15),theme(colors.gray.800/0.05))]',
      };
  }
};
