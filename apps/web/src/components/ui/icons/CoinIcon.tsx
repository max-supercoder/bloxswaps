import Coin from '@web/src/components/ui/icons/svgs/coin.svg';
import Image from 'next/image';

interface CoinIconProps {
  height?: number;
  width?: number;
}

const CoinIcon = function CoinIcon({ height = 14, width = 14 }: CoinIconProps) {
  // Todo: make a much better implementation
  return <Image alt="coin" height={height} src={Coin} width={width} />;
};

export default CoinIcon;
