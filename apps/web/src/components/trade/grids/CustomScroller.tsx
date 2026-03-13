import { useLocale } from "next-intl";

type ScrollerProps = React.ComponentPropsWithRef<"div"> & {
  isRight?: boolean;
  "data-virtuoso-scroller"?: boolean;
};

/**
 * Custom Scroller
 * @description This component is a custom scroller that is used to scroll the items in the virtuoso grid
 * @param isRight - Whether the scroller is on the right side
 * @param data-virtuoso-scroller - Whether the scroller is a virtuoso scroller
 */
const CustomScroller = (props: ScrollerProps) => {
  const { isRight = false, ...restProps } = props;
  const locale = useLocale();
  const isRTL = locale === "ar";
  const effectiveIsRight = isRTL ? !isRight : isRight;

  return (
    <div className="relative w-full h-full">
      <div
        {...restProps}
        className="custom-scroller h-full w-full will-change-transform"
        style={{
          ...restProps.style,
          scrollbarWidth: "thin",
          scrollbarColor: "#EA384D80 transparent",
          overflow: "auto",
          direction: effectiveIsRight ? "ltr" : "rtl",
        }}
      >
        <div style={{ direction: isRTL ? "rtl" : "ltr" }}>
          {restProps.children}
        </div>
      </div>
    </div>
  );
};

CustomScroller.displayName = "CustomScroller";

export default CustomScroller;
