type ScrollerProps = React.ComponentPropsWithRef<'div'> & {
  isRight?: boolean;
  'data-virtuoso-scroller'?: boolean;
};

const CustomScroller = (props: ScrollerProps) => {
  const { isRight = false, ...restProps } = props;

  return (
    <div className="relative w-full h-full">
      <div
        {...restProps}
        className="custom-scroller transition-all h-full w-full"
        style={{
          ...restProps.style,
          scrollbarWidth: 'thin',
          scrollbarColor: isRight ? '#EA384D80 transparent' : '#EA384D80 transparent',
          overflow: 'auto',
          direction: isRight ? 'ltr' : 'rtl',
          paddingLeft: isRight ? '0' : '6px',
        }}
      >
        <div style={{ direction: 'ltr' }}>{restProps.children}</div>
      </div>
    </div>
  );
};

CustomScroller.displayName = 'CustomScroller';

export default CustomScroller;
