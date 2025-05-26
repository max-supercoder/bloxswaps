import Coin from '@web/src/components/ui/icons/svgs/coin.svg';

interface CoinIconProps {
  height?: number;
  width?: number;
}

const CoinIcon = function CoinIcon({ height = 14, width = 14 }: CoinIconProps) {
  // Todo: make a much better implementation
  return <Coin alt="coin" height={height} width={width} />;
};

export default CoinIcon;
