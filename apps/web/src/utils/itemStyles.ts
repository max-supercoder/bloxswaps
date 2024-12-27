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
                typeColor: 'text-[#7F41EB]',
                glowColors: ['#7F41EB00', '#7F41EB', '#7F41EB00'],
                gradient: 'bg-gradient-to-tr from-[#7F41EB]/15 via-[#7F41EB]/5 to-[#7F41EB]/0',
                borderColor: 'border-[#7F41EB]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.purple.500/0.15),theme(colors.purple.900/0.05))]',
            };
        case 'Ancient':
            return {
                typeColor: 'text-[#FF0000]',
                glowColors: ['#FF000000', '#FF0000', '#FF000000'],
                gradient: 'bg-gradient-to-tr from-[#FF0000]/15 via-[#FF0000]/5 to-[#FF0000]/0',
                borderColor: 'border-[#FF0000]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.red.500/0.15),theme(colors.red.900/0.05))]',
            };
        case 'Vintage':
            return {
                typeColor: 'text-[#7B2CBF]',
                glowColors: ['#7B2CBF00', '#7B2CBF', '#7B2CBF00'],
                gradient: 'bg-gradient-to-tr from-[#7B2CBF]/15 via-[#7B2CBF]/5 to-[#7B2CBF]/0',
                borderColor: 'border-[#7B2CBF]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.purple.700/0.15),theme(colors.purple.950/0.05))]',
            };
        case 'Legendary':
            return {
                typeColor: 'text-[#FFD700]',
                glowColors: ['#FFD70000', '#FFD700', '#FFD70000'],
                gradient: 'bg-gradient-to-tr from-[#FFD700]/15 via-[#FFD700]/5 to-[#FFD700]/0',
                borderColor: 'border-[#FFD700]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.yellow.400/0.15),theme(colors.yellow.900/0.05))]',
            };
        case 'Rare':
            return {
                typeColor: 'text-[#4169E1]',
                glowColors: ['#4169E100', '#4169E1', '#4169E100'],
                gradient: 'bg-gradient-to-tr from-[#4169E1]/15 via-[#4169E1]/5 to-[#4169E1]/0',
                borderColor: 'border-[#4169E1]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.blue.500/0.15),theme(colors.blue.900/0.05))]',
            };
        case 'Uncommon':
            return {
                typeColor: 'text-[#32CD32]',
                glowColors: ['#32CD3200', '#32CD32', '#32CD3200'],
                gradient: 'bg-gradient-to-tr from-[#32CD32]/15 via-[#32CD32]/5 to-[#32CD32]/0',
                borderColor: 'border-[#32CD32]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.green.500/0.15),theme(colors.green.900/0.05))]',
            };
        case 'Common':
            return {
                typeColor: 'text-[#808080]',
                glowColors: ['#80808000', '#808080', '#80808000'],
                gradient: 'bg-gradient-to-tr from-[#808080]/15 via-[#808080]/5 to-[#808080]/0',
                borderColor: 'border-[#808080]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.gray.500/0.15),theme(colors.gray.900/0.05))]',
            };
        default:
            return {
                typeColor: 'text-[#A9A9A9]',
                glowColors: ['#0F121C00', '#A9A9A9', '#0F121C00'],
                gradient: 'bg-gradient-to-tr from-[#A9A9A9]/15 via-[#A9A9A9]/5 to-[#A9A9A9]/0',
                borderColor: 'border-[#A9A9A9]',
                radialGradient: 'bg-[radial-gradient(circle,theme(colors.gray.400/0.15),theme(colors.gray.800/0.05))]',
            };
    }
};