import { useState } from "react";
export default function CartSidebar() {
  const [isOpen, setIsopen] = useState(true);

  const collapseSidebar = () => setIsopen(false);

  return (
    <>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-50 transition-opacity"
            onClick={collapseSidebar}
          />
          <div>
            <div className="fixed top-0 right-0 w-full h-full max-w-md bg-white z-50 shadow-2xl flex flex-col animate-slide-in-right "></div>
          </div>
        </>
      )}
    </>
  );
}
