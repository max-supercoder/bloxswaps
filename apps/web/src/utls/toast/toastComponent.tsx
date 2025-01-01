import { Card, CardBody, Chip } from '@nextui-org/react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckIcon, InfoIcon, XIcon } from 'lucide-react';

interface ToastProps {
  heading: string;
  description?: string;
  type?: 'success' | 'error' | 'warning' | 'info';
}

export default function ToastComponent({ heading, description, type = 'info' }: ToastProps) {
  const iconMap = {
    success: <CheckIcon className="h-4 w-4 p-0" />,
    error: <XIcon className="h-4 w-4 p-0" />,
    warning: <AlertTriangle className="h-4 w-4 p-0" />,
    info: <InfoIcon className="h-4 w-4 p-0" />,
  };

  return (
    <AnimatePresence>
      <motion.div
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-[420px]"
        exit={{ opacity: 0 }}
        initial={{ opacity: 0, scale: 0.98 }}
        transition={{
          duration: 0.2,
          ease: 'easeOut',
        }}
      >
        <div className="relative">
          <motion.div
            animate={{ opacity: 1 }}
            className={`absolute inset-0 rounded-lg !bg-gradient-to-r ${
              type === 'success'
                ? 'from-success-300 via-success-400'
                : type === 'error'
                  ? 'from-danger-300 via-danger-400'
                  : type === 'warning'
                    ? 'from-warning-300 via-warning-400'
                    : 'from-primary-300 via-primary-400'
            } to-transparent`}
            initial={{ opacity: 0 }}
          />
          <Card
            classNames={{
              body: `bg-background/90 backdrop-blur-md rounded-lg`,
              base: 'bg-transparent py-[1.01px] pl-[1.01px] rounded-lg',
            }}
          >
            <CardBody className="p-3">
              <div className="flex items-start gap-3">
                <Chip
                  classNames={{
                    base: `flex items-center justify-center rounded-full h-6 w-6 ${
                      type === 'success'
                        ? 'bg-gradient-to-br from-success-300 to-success-500'
                        : type === 'error'
                          ? 'bg-gradient-to-br from-danger-300 to-danger-500'
                          : type === 'warning'
                            ? 'bg-gradient-to-br from-warning-300 to-warning-500'
                            : 'bg-gradient-to-br from-primary-300 to-primary-500'
                    }`,
                    content: `text-black p-0`,
                  }}
                >
                  {iconMap[type]}
                </Chip>
                <motion.div
                  animate={{ opacity: 1 }}
                  className="flex-1 min-w-0 max-w-full"
                  initial={{ opacity: 0 }}
                  transition={{
                    duration: 0.15,
                    delay: 0.1,
                  }}
                >
                  <p className="font-semibold text-foreground">{heading}</p>
                  {description && (
                    <p className="text-sm text-foreground-500 mt-1 whitespace-normal">
                      {description}
                    </p>
                  )}
                </motion.div>
              </div>
            </CardBody>
          </Card>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
