import React from "react";

/**
 * Ikon bulat Huniaja: Material Symbols Rounded (Apache 2.0), font sudah dimuat di public/index.html.
 * Ujung garis dan sudutnya membulat, ketebalan sama di semua ikon. Nama ikon: fonts.google.com/icons.
 * `fill` mengisi penuh ikon (dipakai untuk menu aktif).
 * translate="no" menjaga nama ikon tidak ikut diterjemahkan Google Translate.
 */
export default function Icon({ name, size = 20, fill = false, className = "", style, label, ...rest }) {
  return (
    <span
      translate="no"
      className={`ms notranslate shrink-0 overflow-hidden ${fill ? "ms-fill" : ""} ${className}`}
      style={{ fontSize: size, width: size, height: size, ...style }}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      {...rest}
    >
      {name}
    </span>
  );
}
