import Coin from '@web/src/components/icons/svgs/coin.svg';
import Image from 'next/image';

const CoinIcon = function CoinIcon() {
  // Todo: make a much better implementation
  return <Image alt="coin" height={14} src={Coin} width={14} />;
};

export default CoinIcon;
