import RightTradeMascot from '@web/public/images/receive-trade-bg.png';
import Pattern from '@web/src/components/icons/Pattern';
import RobloxImport from '@web/src/components/icons/svgs/import.svg';
import ItemGlow from '@web/src/components/item/itemGlow';
import clsx from 'clsx';
import Image from 'next/image';

interface IImportCard {
  onClick: () => void;
}

export default function ImportCard({ onClick }: IImportCard) {
  const gradient = 'bg-gradient-to-tr from-bs-red/90 to-transparent';
  const radialGradient = 'bg-radial-gradient-red/10';
  const glowColors = ['#FF0000', '#D70308', '#AA0000'];
  return (
    <div
      className={clsx(
        'w-full h-full min-h-[147.99px] relative overflow-hidden rounded-md group py-[1.2px] pr-[1.2px]'
      )}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={onClick}
    >
      <div className={`h-full w-full ${gradient} absolute inset-0`} />

      <div className="relative rounded-md transition-all duration-200 ease-in-out h-full w-full bg-black">
        <div
          className={`absolute inset-0 rounded-md opacity-10 group-hover:opacity-15 transition-all ${radialGradient} -scale-x-100 h-full w-full`}
        />
        <div
          className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-10 transition-all bg-gradient-to-bl ${gradient} -scale-x-100 h-full w-full`}
        />
        <div
          className={`absolute left-0 top-0 rounded-md opacity-0 group-hover:opacity-10 transition-all bg-gradient-to-tl ${gradient} -scale-x-100 h-full w-full`}
        />
        <div
          className={`absolute inset-0 rounded-md opacity-15 group-hover:opacity-25 transition-all duration-300 ease-in-out ${gradient} -scale-x-100`}
        />

        <div className="absolute top-0 left-0 z-0 w-full h-full opacity-50">
          <Pattern className="w-full h-full" color="#D70308" />
        </div>

        <div className="w-full h-full relative z-10 flex flex-col m-auto items-center justify-center gap-2">
          <Image
            alt="roblox-import"
            className="object-contain h-12 w-12 transition-transform duration-300 ease-in-out group-hover:scale-110 group-hover:-rotate-45"
            src={RobloxImport}
          />
          <p className="text-white text-xl leading-5 font-medium font-rubik text-center">
            Import Inventory
          </p>
        </div>
        <Image
          alt="right-trade-mascot"
          className="h-full w-full object-cover absolute inset-0 opacity-15"
          src={RightTradeMascot}
        />

        <div className="absolute inset-0 transition-all duration-300 ease-in-out opacity-5 group-hover:opacity-30 group-hover:-rotate-180 group-hover:blur-md -scale-x-100">
          <ItemGlow
            endColor={glowColors[2] ?? ''}
            midColor={glowColors[1] ?? ''}
            scale={0.8}
            startColor={glowColors[0] ?? ''}
          />
        </div>
      </div>
    </div>
  );
}
