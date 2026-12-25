/** @type {import('tailwindcss').Config} */
// Token merek Huniaja (P1-1): satu sumber di src/lib/brandTokens.json, juga dipakai src/lib/brand.js.
const brand = require("./src/lib/brandTokens.json");
const plugin = require("tailwindcss/plugin");

// "navyLogo" -> "navy-logo", dipakai untuk nama kelas dan variabel CSS.
const kebab = (s) => s.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const hjColors = Object.fromEntries(Object.entries(brand.colors).map(([k, v]) => [kebab(k), v]));

module.exports = {
    // `overline` is a Tailwind utility; without this an app's own eyebrow-label class draws a line above the text.
    blocklist: ["overline"],
    darkMode: ["class"],
    content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)'
      },
      colors: {
        // Warna merek: bg-hj-blue, text-hj-navy, border-hj-gray, dst.
        hj: hjColors,
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))'
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))'
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))'
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))'
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))'
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))'
        }
      },
      // Huruf merek: font-hj (teks), font-hj-logo (wordmark). font-sans bawaan tidak diubah.
      fontFamily: {
        hj: brand.fonts.sans,
        'hj-logo': brand.fonts.logo
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0'
          },
          to: {
            height: 'var(--radix-accordion-content-height)'
          }
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)'
          },
          to: {
            height: '0'
          }
        }
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out'
      }
    }
  },
  plugins: [
    require("tailwindcss-animate"),
    // Variabel CSS merek untuk CSS biasa dan gaya inline: var(--hj-blue), var(--hj-font) ...
    plugin(({ addBase }) => {
      addBase({
        ':root': {
          ...Object.fromEntries(Object.entries(hjColors).map(([k, v]) => [`--hj-${k}`, v])),
          '--hj-font': brand.fonts.sans.map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ')
        }
      });
    })
  ],
};
