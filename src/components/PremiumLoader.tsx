import "./PremiumLoader.css";

interface PremiumLoaderProps {
  text?: string;
}

export default function PremiumLoader({ text = "Carregando" }: PremiumLoaderProps) {
  return (
    <div className="loader-wrapper">
      <div className="loader" />
      <div className="letter-wrapper">
        {text.split("").map((char, i) => (
          <span key={i} className="loader-letter">
            {char === " " ? "\u00A0" : char}
          </span>
        ))}
      </div>
    </div>
  );
}
