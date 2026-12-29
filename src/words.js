// Serbian for every data-t key (English lives in the HTML), plus the lists that exist in both languages.
export const SR = {
  n0: 'Početak', n3: 'Sajtovi', n4: 'Kontakt',
  h1: 'U ovoj ulici postoje tri problema.', hp: 'Ja sam Stefan i pravim softver u Beogradu. Prođite ulicom sa mnom, pa ću vam pokazati šta sam napravio za svaki od njih.', hb: 'Krenimo', hc: 'Pravo na kontakt',
  a1: 'Devet i petnaest.', a2: 'Kod zubarke zvoni telefon. Njoj su ruke zauzete, a za pultom nema nikoga.', a3: 'Šest zvona. Pacijent prekida vezu i zove sledeću ordinaciju sa spiska.',
  b1: 'Zato sam napravio GLAS AI. On se javi.', b2: 'Telefonska asistentkinja za stomatologe, ordinacije i agencije za nekretnine. Govori srpski, hrvatski i bosanski, zakazuje pravo u Google kalendar, a hitne pozive prebacuje čoveku.', b3: 'Vi ste na vezi. Recite nešto.',
  c1: 'Koliko košta telefon koji se uvek javi', c2: 'Na početku svakog poziva asistentkinja kaže da je veštačka inteligencija i da se razgovor snima. Vi dobijate transkripte i nedeljni izveštaj.', c3: '14 dana, 20 €', c4: 'Probajte na svom broju, do 100 minuta. Tih 20 € se odbija od prve pretplate. Dodatni minut je 0,35 €, a ugovora nema.', c5: 'Zakažite besplatan poziv od 20 minuta', c6: 'Poslušajte kako zvuči',
  d1: 'Pola šest.', d2: 'Zgrada pored, dva sprata više. Mila u junu polaže malu maturu.', d3: 'Otvori zbirku, vidi četrdeset strana zadataka i ponovo je zatvori.',
  e1: 'Zato sam napravio Spremni. Deset minuta dnevno.', e2: 'Srpski, matematika i izborni predmet u kratkim dnevnim vežbama, uz procenu bodova od 40, da zna gde se nalazi. Roditelji imaju svoj pregled.',
  f1: 'Počnite besplatno. Platite kad poželi više.', f2: 'Otvorite spremni.rs', g1: 'Predajete osmacima?', g2: 'Dobijate svoj link, QR kod i učionicu u kojoj vidite napredak svakog učenika, uz saglasnost roditelja. Preporuku dajete samo roditeljima, a za prvu uplatu po učeniku dobijate:', g3: 'kada izaberu mesečni plan', g4: 'kada izaberu Sezonsku kartu', g5: 'Isplata je 14 dana posle njihove uplate.', g6: 'Zakažite demo od 20 minuta', g7: 'Pročitajte uslove',
  i1: 'Dvadeset do osam.', i2: 'Petar obnavlja stare stolice i to radi odlično. Radovi su mu rasuti po Instagramu, pa ljudi samo prođu pored.',
  j1: 'Zato pravim sajtove, deo po deo.', j2: 'Prvo ime, da se zna ko je unutra.', j3: 'Zatim radovi, sakupljeni sa svih strana i lepo osvetljeni.', j4: 'Radno vreme i mapa, da dođu pravog dana.', j5: 'I jedno dugme od kog zvoni njegov telefon.', j6: 'Pozovite Petra',
  k1: 'Sada stavite svoje ime na tablu.', k2: 'Naziv firme', k3: 'Čime se bavite', k4: 'Tenda', k5: 'Jedna uplata za kompletan sajt: usluge, slike, radno vreme, mapa i kontakt.', k6: 'Tražite besplatnu skicu', k7: 'Vidite kako bi mogao da izgleda pre nego što bilo šta platite. Za domen i hosting me pitajte.',
  l1: 'Koji je problem u vašoj ulici?', l2: 'Deset i petnaest uveče. Telefon se javlja, zadaci su rešeni, a stolice se prodaju.',
  m1: 'Telefon', m2: 'Zakažite 20 minuta o GLAS AI', m3: 'Ispit', m4: 'Škole: zakažite demo za Spremni', m5: 'Prazan izlog',
  o1: 'Beograd', o2: 'Ulica i ljudi u njoj su izmišljeni. Proizvodi su pravi.',
};

export const LISTS = {
  en: {
    gPlans: [['Starter', '€99', 'a month', ['300 minutes', 'Booking and handover', 'Basic reports']], ['Professional', '€199', 'a month', ['700 minutes', 'Your own script and tone', 'Priority support']], ['Enterprise', 'Ask me', 'for a quote', ['Several locations', 'Custom integrations', 'Service agreement']]],
    sPlans: [['Free', '0 din', 'Five tasks a day'], ['Spremni Plus', '1.990 din', 'A month, paid by parents'], ['Season pass', '5.990 din', 'One payment for the whole season']],
    free: 'Plus is free for everyone until 3 January 2027.', later: 'The free plan stays free.',
    shop: 'Petar, chairs', hours: ['Open', 'Mon to Fri', '9 to 17'], request: (n, w) => `Hi Stefan, I'd like a website for ${n || 'my business'}${w ? ` (${w})` : ''}. Can you send me a free sketch?`, subject: 'A website for my business',
    calm: 'No rush. Pick one.', copy: 'Copy the message', copied: 'Copied', blocked: 'Copying is blocked here', next: 'Next task', again: 'Start again', paint: 'Awning colour',
    hello: ['Dobar dan, ordinacija Osmeh. Ja sam virtuelna asistentkinja, veštačka inteligencija, i razgovor se snima. Kako mogu da pomognem?', 'Hello, Osmeh dental. I’m a virtual assistant, an AI, and this call is recorded. How can I help?'],
    asks: ['Book a check-up', 'Opening hours', 'A person, please'],
  },
  sr: {
    gPlans: [['Starter', '99 €', 'mesečno', ['300 minuta', 'Zakazivanje i prebacivanje', 'Osnovni izveštaji']], ['Professional', '199 €', 'mesečno', ['700 minuta', 'Vaš scenario i ton', 'Prioritetna podrška']], ['Enterprise', 'Pitajte', 'za ponudu', ['Više lokacija', 'Integracije po meri', 'Ugovor o usluzi']]],
    sPlans: [['Besplatno', '0 din', 'Pet zadataka dnevno'], ['Spremni Plus', '1.990 din', 'Mesečno, plaćaju roditelji'], ['Sezonska karta', '5.990 din', 'Jedna uplata za celu sezonu']],
    free: 'Plus je besplatan za sve do 3. januara 2027.', later: 'Besplatan plan ostaje besplatan.',
    shop: 'Petar, stolice', hours: ['Otvoreno', 'pon do pet', '9 do 17'], request: (n, w) => `Zdravo Stefane, treba mi sajt za ${n || 'moju firmu'}${w ? ` (${w})` : ''}. Možete li da mi pošaljete besplatnu skicu?`, subject: 'Sajt za moju firmu',
    calm: 'Polako. Izaberi jedan odgovor.', copy: 'Kopirajte poruku', copied: 'Kopirano', blocked: 'Kopiranje je ovde blokirano', next: 'Sledeći zadatak', again: 'Ispočetka', paint: 'Boja tende',
    asks: ['Zakaži pregled', 'Radno vreme', 'Traži čoveka'],
  },
};
LISTS.sr.hello = LISTS.en.hello;

/* The assistant speaks Serbian; English readers get a translation under each line. */
export const CALL = [
  { say: ['Dobar dan, treba mi pregled sutra popodne.', 'Hello, I need a check-up tomorrow afternoon.'], reply: ['Slobodan je termin sutra u 16 časova. Upisala sam vas. Vidimo se!', 'Tomorrow at 16:00 is free. I’ve booked you in. See you then!'], book: true },
  { say: ['Do kada radite?', 'How late are you open?'], reply: ['Radnim danima od 9 do 19 časova. Želite li da zakažemo termin?', 'Weekdays from 9 to 19. Would you like to book a visit?'] },
  { say: ['Operater, molim.', 'An operator, please.'], reply: ['Naravno, prebacujem vas na kolegu. Ostanite na vezi.', 'Of course, I’m putting you through to a colleague. Please hold.'] },
];

export const TASKS = [
  { sub: ['Maths', 'Matematika'], q: ['Solve 3(x − 4) = 2x + 5', 'Reši jednačinu 3(x − 4) = 2x + 5'], a: [['x = 9'], ['x = 17'], ['x = 7'], ['x = 1']], ok: 1, why: ['3x − 12 = 2x + 5, so x = 17', '3x − 12 = 2x + 5, pa je x = 17'] },
  { sub: ['Serbian', 'Srpski jezik'], q: ['Which one is spelled correctly?', 'Šta je pravilno napisano?'], a: [['Neznam odgovor.'], ['Ne znam odgovor.'], ['Nisam siguran, nemogu.'], ['Ne ću da pogađam.']], ok: 1, why: ['“Ne” stands apart from the verb: ne znam', 'Rečca „ne“ se piše odvojeno: ne znam'] },
  { sub: ['Biology, elective', 'Biologija, izborni predmet'], q: ['Where in a plant cell does photosynthesis happen?', 'U kom delu biljne ćelije se odvija fotosinteza?'], a: [['Nucleus', 'Jedro'], ['Mitochondrion', 'Mitohondrija'], ['Chloroplast', 'Hloroplast'], ['Vacuole', 'Vakuola']], ok: 2, why: ['Chloroplasts hold the chlorophyll that catches light', 'Hloroplasti sadrže hlorofil koji hvata svetlost'] },
];
