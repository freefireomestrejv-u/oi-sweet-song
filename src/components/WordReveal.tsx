import { motion } from "framer-motion";
import React from "react";

interface WordRevealProps {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "span";
  delay?: number;
}

export function WordReveal({ text, className = "", as: Tag = "h2", delay = 0 }: WordRevealProps) {
  const words = text.split(" ");

  return (
    <Tag className={className}>
      {words.map((word, i) => (
        <motion.span
          key={i}
          className="inline-block mr-[0.3em]"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.5 }}
          transition={{
            duration: 0.4,
            ease: "easeOut",
            delay: delay + i * 0.06,
          }}
        >
          {word}
        </motion.span>
      ))}
    </Tag>
  );
}
