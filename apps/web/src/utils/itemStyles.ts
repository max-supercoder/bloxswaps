export interface ItemStyling {
  typeColor: string;
  glowColors: string[];
  gradient: string;
  borderColor: string;
  radialGradient: string;
}

export const getItemCardStylings = (rarity: string): ItemStyling => {
  switch (rarity) {
    case 'Godly':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#9F6EFF] via-[#7F41EB] to-[#6833C9]',
        glowColors: ['#7F41EB00', '#7F41EB', '#7F41EB00'],
        gradient: 'bg-gradient-to-tr from-[#7F41EB90] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#7F41EB]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.purple.500/0.15),theme(colors.purple.900/0.05))]',
      };
    case 'Ancient':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#FF6B6B] via-[#FF0000] to-[#CC0000]',
        glowColors: ['#FF000000', '#FF0000', '#FF000000'],
        gradient: 'bg-gradient-to-tr from-[#FF000030] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#FF0000]',
        radialGradient:
          'bg-[radial-gradient(circle,theme(colors.red.500/0.15),theme(colors.red.900/0.05))]',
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
      };
    case 'Rare':
      return {
        typeColor:
          'bg-gradient-to-r text-transparent bg-clip-text from-[#6B8FFF] via-[#4169E1] to-[#2850B8]',
        glowColors: ['#4169E100', '#4169E1', '#4169E100'],
        gradient: 'bg-gradient-to-tr from-[#4169E190] via-[#0F121C] to-[#0F121C]',
        borderColor: 'border-[#4169E1]',
        radialGradient:
          'bg-[radial-gradient(circle,_theme(colors.blue.500/0.15),_theme(colors.blue.900/0.05))]',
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
      };
  }
};
