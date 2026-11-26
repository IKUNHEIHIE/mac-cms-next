/**
 * Pre-paint theme bootstrapper that sets `data-mx-theme` and `<meta name="color-scheme">`
 * synchronously before first paint to prevent light/dark flicker.
 */
export default function MxThemeScript({ defaultMode }: { defaultMode: "sky" | "dark" }) {
  const safeDefault = defaultMode === "dark" ? "dark" : "sky";
  const colorScheme = safeDefault === "dark" ? "dark" : "light";

  const bootstrapScript = `(function(){var m="${safeDefault}";function apply(v){document.documentElement.dataset.mxTheme=v;var meta=document.querySelector('meta[name="color-scheme"]');if(meta){meta.setAttribute("content",v==="dark"?"dark":"light");}}try{var s=localStorage.getItem("mxone_theme");if(s==="sky"||s==="dark")m=s;}catch(e){}apply(m);if(!window.__mxThemeSync){window.__mxThemeSync=true;window.addEventListener("storage",function(e){if(e.key==="mxone_theme"&&(e.newValue==="sky"||e.newValue==="dark"))apply(e.newValue);});}})();`;

  return (
    <>
      <meta name="color-scheme" content={colorScheme} />
      <script dangerouslySetInnerHTML={{ __html: bootstrapScript }} />
    </>
  );
}
