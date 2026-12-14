import React, { createContext, useContext, useState } from "react";

export const SidebarContext = createContext(null);

export const SidebarProvider = ({ children }) => {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <SidebarContext.Provider value={{ showMenu, setShowMenu }}>
      {children}
    </SidebarContext.Provider>
  );
};

export const useSidebar = () => useContext(SidebarContext);
