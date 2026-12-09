
import React, { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, className = '' }) => {
  return (
    <div
      className={`rounded-2xl border border-[#E2EAF5] bg-white shadow-none ${className}`}
    >
      {children}
    </div>
  );
};

export default Card;
