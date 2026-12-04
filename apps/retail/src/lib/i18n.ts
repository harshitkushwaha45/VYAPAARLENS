export type UILang = 'en' | 'hi';

export const UI_STRINGS: Record<UILang, Record<string, string>> = {
  en: {
    dashboard: 'Dashboard',
    onboarding: 'Onboarding',
    products: 'Products & Variants',
    inventory: 'Inventory & Ledger',
    imports: 'CSV / Excel Import',
    intelligence: 'Inventory Intelligence',
    sales: 'Sales & Reports',
    aiAssistant: 'AI Insights Assistant',
    crm: 'CRM & Campaigns',
    settings: 'Stores & Settings',
    adminPortal: 'Platform Admin',
    storefront: 'Digital Storefront',
    logout: 'Logout',
  },
  hi: {
    dashboard: 'डैशबोर्ड',
    onboarding: 'ऑनबोर्डिंग',
    products: 'उत्पाद और वेरिएंट',
    inventory: 'इन्वेंटरी और लेज़र',
    imports: 'CSV / Excel इम्पोर्ट',
    intelligence: 'इन्वेंटरी इंटेलिजेंस',
    sales: 'बिक्री और रिपोर्ट्स',
    aiAssistant: 'AI बिज़नेस असिस्टेंट',
    crm: 'ग्राहक CRM और अभियान',
    settings: 'स्टोर और सेटिंग्स',
    adminPortal: 'प्लेटफ़ॉर्म एडमिन',
    storefront: 'डिजिटल स्टोरफ्रंट',
    logout: 'लॉग आउट',
  },
};
