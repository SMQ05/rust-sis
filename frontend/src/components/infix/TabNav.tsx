"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

// ============================================
// Types
// ============================================

export interface Tab {
  id: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  badge?: number;
}

interface TabNavProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  variant?: "default" | "pills" | "boxed";
}

interface TabContentProps {
  activeTab: string;
  tabs: { id: string; content: React.ReactNode }[];
}

// ============================================
// Tab Navigation Component
// ============================================

export function TabNav({
  tabs,
  activeTab,
  onTabChange,
  variant = "default",
}: TabNavProps) {
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);

  const checkScroll = () => {
    const container = scrollContainerRef.current;
    if (container) {
      setShowLeftArrow(container.scrollLeft > 0);
      setShowRightArrow(
        container.scrollLeft < container.scrollWidth - container.clientWidth
      );
    }
  };

  React.useEffect(() => {
    checkScroll();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener("scroll", checkScroll);
      window.addEventListener("resize", checkScroll);
      return () => {
        container.removeEventListener("scroll", checkScroll);
        window.removeEventListener("resize", checkScroll);
      };
    }
  }, []);

  const scroll = (direction: "left" | "right") => {
    const container = scrollContainerRef.current;
    if (container) {
      const scrollAmount = 200;
      container.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth",
      });
    }
  };

  const variantClasses = {
    default: "infix-tabs",
    pills: "flex gap-2 p-1 bg-[#f5f5f5] rounded-lg",
    boxed: "flex border-b border-[#e5e5e5]",
  };

  return (
    <div className="relative">
      {/* Left Arrow */}
      {showLeftArrow && (
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 bottom-0 z-10 w-12 bg-gradient-to-r from-white to-transparent flex items-center justify-center"
        >
          <ChevronLeft size={20} className="text-[#828bb2]" />
        </button>
      )}

      {/* Right Arrow */}
      {showRightArrow && (
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 bottom-0 z-10 w-12 bg-gradient-to-l from-white to-transparent flex items-center justify-center"
        >
          <ChevronRight size={20} className="text-[#828bb2]" />
        </button>
      )}

      {/* Tabs Container */}
      <div
        ref={scrollContainerRef}
        className={cn(
          "overflow-x-auto scrollbar-hide",
          variantClasses[variant]
        )}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => !tab.disabled && onTabChange(tab.id)}
            disabled={tab.disabled}
            className={cn(
              "whitespace-nowrap transition-all flex items-center gap-2",
              variant === "default" && [
                "px-5 py-4 text-sm font-medium border-b-2",
                activeTab === tab.id
                  ? "text-[#7c32ff] border-[#7c32ff]"
                  : "text-[#828bb2] border-transparent hover:text-[#7c32ff]",
                tab.disabled && "opacity-50 cursor-not-allowed",
              ],
              variant === "pills" && [
                "px-4 py-2 text-sm font-medium rounded-md",
                activeTab === tab.id
                  ? "bg-white text-[#7c32ff] shadow-sm"
                  : "text-[#828bb2] hover:text-[#415094]",
                tab.disabled && "opacity-50 cursor-not-allowed",
              ],
              variant === "boxed" && [
                "px-5 py-3 text-sm font-medium border-b-2 -mb-[1px]",
                activeTab === tab.id
                  ? "text-[#7c32ff] border-[#7c32ff] bg-white"
                  : "text-[#828bb2] border-transparent hover:text-[#415094] hover:border-[#e0e0e0]",
                tab.disabled && "opacity-50 cursor-not-allowed",
              ]
            )}
          >
            {tab.icon && <span>{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className={cn(
                  "ml-1 px-2 py-0.5 text-xs rounded-full",
                  activeTab === tab.id
                    ? "bg-[#7c32ff] text-white"
                    : "bg-[#e5e5e5] text-[#415094]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ============================================
// Tab Content Component
// ============================================

export function TabContent({ activeTab, tabs }: TabContentProps) {
  const activeContent = tabs.find((tab) => tab.id === activeTab);

  return (
    <div className="infix-tab-content">
      {activeContent?.content || null}
    </div>
  );
}

// ============================================
// Vertical Tabs Component
// ============================================

interface VerticalTabsProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

export function VerticalTabs({
  tabs,
  activeTab,
  onTabChange,
}: VerticalTabsProps) {
  return (
    <div className="flex">
      {/* Tab List */}
      <div className="w-48 border-r border-[#e5e5e5] pr-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => !tab.disabled && onTabChange(tab.id)}
            disabled={tab.disabled}
            className={cn(
              "w-full text-left px-4 py-3 text-sm font-medium rounded-lg mb-1 transition-all flex items-center gap-3",
              activeTab === tab.id
                ? "bg-[#f9f5ff] text-[#7c32ff]"
                : "text-[#828bb2] hover:bg-[#f5f5f5] hover:text-[#415094]",
              tab.disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {tab.icon && <span>{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && tab.badge > 0 && (
              <span
                className={cn(
                  "ml-auto px-2 py-0.5 text-xs rounded-full",
                  activeTab === tab.id
                    ? "bg-[#7c32ff] text-white"
                    : "bg-[#e5e5e5] text-[#415094]"
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 pl-6">
        <TabContent
          activeTab={activeTab}
          tabs={tabs.map((tab) => ({ id: tab.id, content: null }))}
        />
      </div>
    </div>
  );
}

// ============================================
// Tabs Container (Complete Component)
// ============================================

interface TabsContainerProps {
  tabs: (Tab & { content: React.ReactNode })[];
  defaultTab?: string;
  variant?: "default" | "pills" | "boxed";
  className?: string;
}

export function TabsContainer({
  tabs,
  defaultTab,
  variant = "default",
  className,
}: TabsContainerProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id);

  return (
    <div className={cn("infix-white-box", className)}>
      <TabNav
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        variant={variant}
      />
      <TabContent
        activeTab={activeTab}
        tabs={tabs.map(({ id, content }) => ({ id, content }))}
      />
    </div>
  );
}
