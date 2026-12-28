export type Language = 'en' | 'sw';
export type Paper = 'privacy' | 'terms';

interface Text {
  title: string;
  draft: string;
  sections: { title: string; lines: string[] }[];
}

/**
 * Drafts. A lawyer in Tanzania must read them, and the words in square brackets must be filled in,
 * before anyone outside the team uses the app. Remove `draft` then.
 */
export const texts: Record<Paper, Record<Language, Text>> = {
  privacy: {
    en: {
      title: 'Privacy notice',
      draft: 'Draft. Not yet reviewed by a lawyer.',
      sections: [
        { title: 'Who is responsible', lines: ['[Company name and address], registered with the Personal Data Protection Commission under number [number]. Write to [email address] about your data.'] },
        {
          title: 'What we keep',
          lines: [
            'Your name, your email and a scrambled form of your password.',
            'The accounts, entries, plans, savings, investments and debts that you record.',
            'Bank and phone messages that you paste, statements that you import, and files that you add.',
            'When and from what kind of device you signed in, and a list of important changes to your account.',
          ],
        },
        { title: 'What we never ask for', lines: ['We never ask for a bank PIN, a mobile money PIN or a one-time code from your bank. Never give them to anyone who says they are from us.'] },
        {
          title: 'What we use it for',
          lines: ['Only to show you your own money, answer your questions about it and keep your account safe. We do not sell it, show advertisements or use it to judge whether you may borrow.', 'Receipt photos are read on your own device. The photo reaches us only when you save it.'],
        },
        { title: 'Who else sees it', lines: ['The companies that run our server and send our emails handle it for us: [names and countries]. We give it to an authority only when the law requires it.'] },
        { title: 'How long we keep it', lines: ['Until you delete your account. Everything is then removed at once, and from backups after [number] days.'] },
        { title: 'Your rights', lines: ['You can see and correct your data in the app, take all of it with Export my data, and remove it with Delete account. You can object to how we use it and complain to the Personal Data Protection Commission.'] },
        { title: 'If something goes wrong', lines: ['If your data is exposed, we tell you and the Commission without delay, with what happened and what to do.'] },
      ],
    },
    sw: {
      title: 'Taarifa ya faragha',
      draft: 'Rasimu. Bado haijapitiwa na mwanasheria.',
      sections: [
        { title: 'Nani anawajibika', lines: ['[Jina na anwani ya kampuni], iliyosajiliwa na Tume ya Ulinzi wa Taarifa Binafsi kwa namba [namba]. Tuandikie kupitia [barua pepe] kuhusu taarifa zako.'] },
        {
          title: 'Tunachohifadhi',
          lines: [
            'Jina lako, barua pepe yako na nenosiri lako likiwa limefichwa.',
            'Akaunti, miamala, mipango, akiba, uwekezaji na madeni unayorekodi.',
            'Ujumbe wa benki na simu unaoubandika, taarifa za akaunti unazoingiza, na mafaili unayoongeza.',
            'Muda ulioingia na aina ya kifaa ulichotumia, pamoja na orodha ya mabadiliko muhimu ya akaunti yako.',
          ],
        },
        { title: 'Tusichokuomba kamwe', lines: ['Hatuombi kamwe PIN ya benki, PIN ya pesa za simu wala namba ya siri ya mara moja kutoka benki. Usimpe mtu yeyote anayesema anatoka kwetu.'] },
        {
          title: 'Tunaitumia kwa nini',
          lines: ['Kukuonyesha fedha zako mwenyewe, kujibu maswali yako kuhusu fedha hizo na kulinda akaunti yako tu. Hatuziuzi, hatuonyeshi matangazo, wala hatuzitumii kuamua kama unastahili mkopo.', 'Picha za risiti husomwa kwenye kifaa chako. Picha hutufikia pale tu unapoihifadhi.'],
        },
        { title: 'Nani mwingine anaziona', lines: ['Kampuni zinazoendesha seva yetu na kutuma barua pepe zetu huzishughulikia kwa niaba yetu: [majina na nchi]. Tunazitoa kwa mamlaka pale tu sheria inapotaka.'] },
        { title: 'Tunazihifadhi kwa muda gani', lines: ['Hadi utakapofuta akaunti yako. Kisha kila kitu huondolewa mara moja, na kwenye nakala rudufu baada ya siku [idadi].'] },
        { title: 'Haki zako', lines: ['Unaweza kuona na kusahihisha taarifa zako ndani ya programu, kuzichukua zote kwa Export my data, na kuziondoa kwa Delete account. Unaweza kupinga jinsi tunavyozitumia na kulalamika kwa Tume ya Ulinzi wa Taarifa Binafsi.'] },
        { title: 'Kukitokea tatizo', lines: ['Taarifa zako zikivuja, tutakujulisha wewe na Tume bila kuchelewa, tukieleza kilichotokea na cha kufanya.'] },
      ],
    },
  },
  terms: {
    en: {
      title: 'Terms of use',
      draft: 'Draft. Not yet reviewed by a lawyer.',
      sections: [
        { title: 'What this is', lines: ['A notebook for your money. It keeps what you record and calculates from it. It is not a bank: it holds no money, moves no money and is not connected to your bank or phone company.'] },
        { title: 'The figures', lines: ['Balances and forecasts are only as right as what you record. A forecast is an estimate, not a promise. Compare your accounts with the real balances often.', 'Nothing here is financial, tax or investment advice.'] },
        { title: 'Your account', lines: ['One account is for one person. Keep your password to yourself and tell us at once if someone else has used your account.', 'You must be old enough to make a contract, or have the permission of a parent or guardian.'] },
        { title: 'What you may not do', lines: ['Do not record other people’s private data without their permission, try to reach the data of others, or disturb the service.'] },
        { title: 'Price', lines: ['[Prices, what each plan includes, how payment works and how to stop.]'] },
        { title: 'Ending', lines: ['You can leave at any time and take your data with you. If we stop the service, we tell you at least [number] days before, so you can export it.'] },
        { title: 'Responsibility', lines: ['[Limits of responsibility, as the law of Tanzania allows.] The law of the United Republic of Tanzania applies.'] },
      ],
    },
    sw: {
      title: 'Masharti ya matumizi',
      draft: 'Rasimu. Bado haijapitiwa na mwanasheria.',
      sections: [
        { title: 'Hii ni nini', lines: ['Ni daftari la fedha zako. Linahifadhi unachorekodi na kukokotoa kutokana nacho. Si benki: halishiki fedha, halihamishi fedha na halijaunganishwa na benki wala kampuni yako ya simu.'] },
        { title: 'Takwimu', lines: ['Salio na makadirio ni sahihi kwa kadiri unavyorekodi. Makadirio si ahadi. Linganisha akaunti zako na salio halisi mara kwa mara.', 'Hakuna kilichomo humu ambacho ni ushauri wa fedha, kodi au uwekezaji.'] },
        { title: 'Akaunti yako', lines: ['Akaunti moja ni ya mtu mmoja. Tunza nenosiri lako na utujulishe mara moja mtu mwingine akitumia akaunti yako.', 'Lazima uwe na umri wa kuingia mkataba, au uwe na ruhusa ya mzazi au mlezi.'] },
        { title: 'Usichoruhusiwa', lines: ['Usirekodi taarifa binafsi za watu wengine bila ruhusa yao, usijaribu kufikia taarifa za wengine, wala usivuruge huduma.'] },
        { title: 'Bei', lines: ['[Bei, kila mpango una nini, malipo yanavyofanyika na jinsi ya kusitisha.]'] },
        { title: 'Kusitisha', lines: ['Unaweza kuondoka wakati wowote na kuchukua taarifa zako. Tukisitisha huduma, tutakujulisha angalau siku [idadi] kabla, ili uzichukue.'] },
        { title: 'Wajibu', lines: ['[Mipaka ya wajibu, kadiri sheria za Tanzania zinavyoruhusu.] Sheria za Jamhuri ya Muungano wa Tanzania zitatumika.'] },
      ],
    },
  },
};
