import React from "react";
import "./flower.css";

export default function FlowerShower({ count = 26 }) {
  return (
    <div className="flower-shower" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flower"
          style={{
            left: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 0.7}s`,
            fontSize: `${Math.random() * 12 + 18}px`,
          }}
        >
          🌸
        </div>
      ))}
    </div>
  );
}
