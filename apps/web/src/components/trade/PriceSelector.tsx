import { Accordion, AccordionItem, cn, Divider, Input, Slider } from '@nextui-org/react';
import Coin from '@web/src/components/icons/svgs/coin.svg';
import { ChangeEvent, useState } from 'react';
import AnimatedImage from '../common/AnimatedImage';

export default function PriceSelector({ highestPrice }: { highestPrice: number }) {
  const [value, setValue] = useState<number[]>([0, highestPrice]);

  const handleChange = (newValue: number | number[]) => {
    if (!Array.isArray(newValue)) return;

    setValue(newValue);
  };

  const handleInputChange = (type: 'min' | 'max') => (event: ChangeEvent<HTMLInputElement>) => {
    const newValue = isNaN(parseFloat(event.target.value)) ? 0 : parseFloat(event.target.value);
    const updatedValue =
      type === 'min' ? [newValue ?? 0, value[1] ?? 0] : [value[0] ?? 0, newValue ?? 0];

    setValue(updatedValue);
  };

  return (
    <Accordion className="!px-0 bg-transparent" defaultExpandedKeys={['1']}>
      <AccordionItem
        key="1"
        aria-label="Price"
        className="mt-5 rounded-lg !shadow-none"
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content: 'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold font-rubik',
          base: 'py-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md px-4',
        }}
        title="Price:"
      >
        <div className="mt-2.5 flex gap-2 items-center w-full justify-between max-w-full">
          <Input
            classNames={{
              base: 'bg-custom-gray rounded-md border border-grey text-white/80 font-rubik h-7 shadow-md',
              input:
                '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm',
              innerWrapper: 'h-full',
              inputWrapper: 'h-full min-h-7 pl-2 pr-0',
            }}
            id="min-input"
            max={highestPrice}
            min={0}
            placeholder="0"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={20} src={Coin} width={20} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[0] ?? 0).toString()}
            onChange={handleInputChange('min')}
          />
          <Divider className="bg-white w-full max-w-2 h-[2px]" />
          <Input
            classNames={{
              base: 'bg-gray-900/40 rounded-md border border-slate-700 text-white/80 font-rubik h-7 shadow-md',
              input:
                '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.25rem] text-sm',
              innerWrapper: 'h-full',
              inputWrapper:
                'h-full rounded-md min-h-7 pl-2 pr-0 w-full border-1 border-[#FFFFFF05] shadow-input bg-[#191D2973]',
            }}
            id="max-input"
            max={highestPrice}
            min={0}
            placeholder="0"
            startContent={
              <div className="pointer-events-none flex h-full items-center">
                <AnimatedImage alt="coin" height={14} src={Coin} width={14} />
              </div>
            }
            step={1}
            type="number"
            value={Math.round(value[1] ?? 0).toString()}
            onChange={handleInputChange('max')}
          />
        </div>

        <Slider
          className="w-full transition-all"
          classNames={{
            trackWrapper: 'w-full p-0',
            track: 'w-full px-0 bg-deep-blue/60 h-[6px] bg-[#323951] rounded-md border-x-0',
            filler: 'w-full bg-[#ea384d] transition-transform',
          }}
          isDisabled={highestPrice === 0}
          maxValue={highestPrice}
          minValue={0}
          renderThumb={({ index, ...props }) => (
            <div
              {...props}
              className="group relative p-1 top-1/2 bg-[#191D29] border-[#323951] shadow-xl rounded-full cursor-grab data-[dragging=true]:cursor-grabbing"
            >
              <div className="absolute inset-0 rounded-full bg-[#EA384D]/20 blur-lg transition-opacity" />
              <div className="absolute -inset-1 rounded-full bg-[#EA384D]/10 blur-lg" />
              <div className="absolute -inset-0.5 rounded-full bg-[#191D29]" />
              <div className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-[#EA384D] to-[#952f3b] opacity-15" />
              <span
                className={cn(
                  'transition-transform shadow-xl rounded-full w-2 h-2 block group-data-[dragging=true]:scale-[1.8] relative z-10 opacity-50',
                  index === 0
                    ? 'bg-gradient-to-br from-[#EA384D] to-[#952f3b] shadow-[0_0_25px_rgba(234,56,77,0.2)]'
                    : 'bg-gradient-to-br from-[#952f3b] to-[#EA384D] shadow-[0_0_25px_rgba(234,56,77,0.2)]'
                )}
              />
            </div>
          )}
          showTooltip={true}
          step={1}
          tooltipValueFormatOptions={{ style: 'currency', currency: 'USD' }}
          value={value}
          onChange={handleChange}
        />
      </AccordionItem>
    </Accordion>
  );
}
