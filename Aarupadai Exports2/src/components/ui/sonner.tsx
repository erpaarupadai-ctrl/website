import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast glass-strong text-white border-white/15 shadow-2xl rounded-2xl",
          description: "text-white/75",
          actionButton: "bg-[#E65100] text-white hover:bg-[#BF4300]",
          cancelButton: "bg-white/10 text-white hover:bg-white/20",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
