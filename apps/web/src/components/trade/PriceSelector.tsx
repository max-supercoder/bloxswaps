import { Accordion, AccordionItem, Divider, Input, Slider, SliderRenderThumbProps } from '@nextui-org/react'
import React, { ChangeEvent, useState } from 'react'

export default function PriceSelector({ highestPrice }: { highestPrice: number }) {
  const [inputValue, setInputValue] = useState({
    min: '0',
    max: Math.round(highestPrice).toString()
  });
  const [sliderValue, setSliderValue] = useState<number[]>([0, highestPrice]);

  const handleSliderChange = (changeValue: number[]) => {
    if (changeValue.length !== 2) return;

    setSliderValue(changeValue);
    setInputValue({
      min: Math.round(changeValue[0]).toString(),
      max: Math.round(changeValue[1]).toString()
    });
    // Update global filters
    // debouncedSetFilters(changeValue);
  };

  const handleSliderChangeEnd = (changeValue: number[]) => {
    //todo: later
  };

  const round = (num: number) => {
    return Math.round(num * 100) / 100;
  };

  const handleInputChange = (type: 'min' | 'max') => (event: ChangeEvent<HTMLInputElement>) => {
    const newValue = round(parseFloat(event.target.value)) || 0;
    setInputValue(prev => ({ ...prev, [type]: Math.round(+event.target.value).toString() }));

    // Update slider value and global filters
    const newSliderValue = type === 'min' ? [newValue, sliderValue[1]] : [sliderValue[0], newValue];
    setSliderValue(newSliderValue);

  };

  return (

    <Accordion defaultExpandedKeys={["1"]} className='!px-0 bg-transparent'>
      <AccordionItem key="1" aria-label="Price" title="Price:"
        className=
        'mt-5 rounded-lg !shadow-none'
        classNames={{
          heading: 'font-semibold text-xs leading-4',
          trigger: '!py-0 pb-2 justify-between data-[focus-visible=true]:outline-none',
          indicator: 'data-[open=true]:-rotate-90 transition',
          content:
            'py-0 text-foreground-foreground text-left flex flex-col gap-2.5',
          title: 'text-white text-[14px] font-semibold font-rubik',
          base: 'p-2.5 mt-5 w-full !bg-dark-blue-two !shadow-custom-light rounded-md'
        }}
      >

        <div className='mt-2.5 flex gap-2 items-center w-full justify-between max-w-full'>
          <Input
            id='min-input'
            type='number'
            placeholder='0'
            onChange={handleInputChange('min')}
            fullWidth={false}
            value={inputValue.min}
            min={0}
            step={0.01}
            max={highestPrice}
            classNames={{
              base: 'bg-custom-gray rounded-md border border-grey text-white/80 text-base font-medium h-7 shadow-md',
              input: '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7 !px-[0.5rem]',
              innerWrapper: 'h-full',
              inputWrapper: 'h-full min-h-7 pr-0'
            }}
            startContent={
              <div className='pointer-events-none flex h-full items-center'>
                <span className='text-white/80 text-base'>$</span>
              </div>
            }
            className='!border-transparent !focus:border-transparent !focus:ring-0 shadow'
          />
          <Divider className='bg-white w-full max-w-2 h-[2px]' />
          <Input
            id='max-input'
            type='number'
            placeholder='0'
            onChange={handleInputChange('max')}
            fullWidth={false}
            value={inputValue.max}
            min={0}
            step={0.01}
            max={highestPrice}
            classNames={{
              base: 'bg-gray-900/40 rounded-md border border-slate-700 text-white/80 text-base font-medium h-7 shadow-md',
              input: '!outline-none border-transparent !focus:border-transparent !focus:ring-0 !border-0 placeholder:text-white h-7',
              innerWrapper: 'h-full',
              inputWrapper: 'h-full rounded-md min-h-7 pr-0 w-full border-1 border-[#FFFFFF05] shadow-input bg-[#191D2973]'
            }}
            startContent={
              <div className='pointer-events-none flex h-full items-center'>
                <span className='text-white/80 text-base'>$</span>
              </div>
            }
            className='!border-transparent !focus:border-transparent !focus:ring-0'
          />
        </div>
        <Slider
          isDisabled={highestPrice === 0}
          minValue={0}
          maxValue={highestPrice}
          showTooltip={true}
          aria-label='price-slider'
          defaultValue={[0, 900]}
          value={sliderValue}
          onChange={(value: number | number[]) => {
            if (Array.isArray(value)) {
              handleSliderChange(value);
            } else {
              handleSliderChange([value]);
            }
          }}
          onChangeEnd={(value: number | number[]) => {
            if (Array.isArray(value)) {
              handleSliderChangeEnd(value);
            } else {
              handleSliderChangeEnd([value]);
            }
          }}
          className='w-full transition-all'
          classNames={{
            trackWrapper: 'w-full p-0',
            track: 'w-full px-0 bg-deep-blue/60 h-[6px] bg-[#323951] rounded-md border-x-0',
            filler: 'w-full bg-[#ea384d] transition-transform'
          }}
          renderThumb={({ ...props }: SliderRenderThumbProps) => (
            <div
              {...props}
              className='group w-[0.6rem] h-[0.6rem] bg-red-500 rounded-md border-2 border-zinc-900 top-1/2 cursor-grab data-[dragging=true]:cursor-grabbing'
            >
              <span className='transition-transform bg-slider shadow-sm rounded-full p-0 block' />
            </div>
          )}
          tooltipProps={{
            offset: 0,
            showArrow: false,
            placement: 'top',
            className: '',
            delay: 0,
            closeDelay: 0,
            motionProps: {
              variants: {
                exit: {
                  opacity: 0,
                  transition: {
                    duration: 0.1,
                    ease: 'easeIn'
                  }
                },
                enter: {
                  opacity: 1,
                  transition: {
                    duration: 0.15,
                    ease: 'easeOut'
                  }
                }
              }
            },
            classNames: {
              base: 'transition-transform',
              content:
                'py-1 px-2 shadow-xl transition-transform scale-50 data-[open=true]:scale-100 text-white/80 text-sm bg-deep-blue rounded-lg border-1 border-white-16'
            }
          }}
        />

      </AccordionItem>
    </Accordion >
  )
}
