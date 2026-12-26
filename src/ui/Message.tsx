// The visitor cannot choose a language before the town is there, so a message is written in all three.
const TEXTS = {
  "no-webgl": {
    ar: "تحتاج هذه الصفحة إلى WebGL 2 لرسم المدينة بالأبعاد الثلاثة، وهذا المتصفح لا يوفره. استخدم إصدارا حديثا من Firefox أو Chrome أو Edge أو Safari، وتأكد من تفعيل تسريع العتاد.",
    fr: "Cette page a besoin de WebGL 2 pour dessiner la ville en 3D, et ce navigateur ne le propose pas. Utilisez une version récente de Firefox, Chrome, Edge ou Safari, et vérifiez que l’accélération matérielle est activée.",
    en: "This page needs WebGL 2 to draw the town in 3D, and this browser does not offer it. Use a recent version of Firefox, Chrome, Edge or Safari, and check that hardware acceleration is turned on.",
  },
  failed: {
    ar: "تعذر تحميل المدينة. تحقق من الاتصال ثم أعد تحميل الصفحة.",
    fr: "La ville n’a pas pu être chargée. Vérifiez la connexion, puis rechargez la page.",
    en: "The town could not be loaded. Check the connection, then load the page again.",
  },
  page: {
    ar: "تعذر تحميل الصفحة. تحقق من الاتصال ثم أعد تحميلها.",
    fr: "La page n’a pas pu être chargée. Vérifiez la connexion, puis rechargez-la.",
    en: "The page could not be loaded. Check the connection, then load it again.",
  },
};

export function Message({ about }: { about: keyof typeof TEXTS }) {
  const texts = TEXTS[about];
  return (
    <div className="cover" role="alert">
      <p lang="ar" dir="rtl">
        {texts.ar}
      </p>
      <p lang="fr" dir="ltr">
        {texts.fr}
      </p>
      <p lang="en" dir="ltr">
        {texts.en}
      </p>
      {about !== "no-webgl" && (
        <button type="button" onClick={() => location.reload()}>
          <span lang="ar">إعادة التحميل</span> · <span lang="fr">Recharger</span> · Reload
        </button>
      )}
    </div>
  );
}
