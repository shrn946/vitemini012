// The topic pages: /topic/food and so on. A video belongs to a topic by its hashtags, or by a clear word in its title.
// Used by the website, the server's own pages and the sitemap, so a new topic only has to be added here.
// `tag` is the hashtag that the upload form writes; `tags` are all that count.
// `kind` completes "Short … video on MiniGiggles." in the description of a video page. A `broad` category holds many kinds of videos, so it comes last under a video.
export type Topic = { slug: string; tag: string; name: string; kind: string; heading: string; title: string; about: string; intro: string; more: string; tags: string; words?: string; broad?: boolean };
export const topics: Topic[] = [
  { slug: 'ai-comedy', tag: 'AIAnimation', name: 'AI Comedy', kind: 'AI comedy', heading: 'AI Comedy Videos', title: 'Funny AI Videos and AI Comedy Shorts | MiniGiggles',
    about: 'Watch funny AI videos: short AI-generated comedy with desi jokes, quick replies and situations everyone knows. Free to watch, most under a minute.',
    intro: 'Characters that do not exist, in situations that happen every day. This is comedy written for a laugh and brought to life with AI.',
    more: 'We use AI tools for the pictures, the movement and the voices, and people choose the jokes. The characters are not real people, even when they sound like someone in your family.',
    tags: 'aianimation aicomedy aivideo', broad: true },
  { slug: 'desi', tag: 'DesiComedy', name: 'Desi Comedy', kind: 'desi comedy', heading: 'Desi Comedy Videos', title: 'Desi Comedy and Pakistani Funny Videos | MiniGiggles',
    about: 'Desi comedy shorts about life in Pakistan: the mohalla, the bazaar, bus rides, uninvited guests and clever jugaad. Pakistani comedy in short clips.',
    intro: 'The mohalla, the bazaar, the crowded bus and the guest who arrives without a call. If you grew up with this, you will know every scene.',
    more: 'You will meet Baba Ji with advice for everyone, drivers who know a shortcut, and people who can repair anything with a piece of string.',
    tags: 'desicomedy pakistanicomedy desijugaad mohallacomedy villagelife mehmannawazi rickshaw travelcomedy babaji murshid lahore faisalabad pakistan bazaarcomedy sasural khansahab', words: 'desi pakistani mohalla lahori', broad: true },
  { slug: 'urdu', tag: 'UrduComedy', name: 'Urdu Comedy', kind: 'Urdu comedy', heading: 'Urdu Funny Videos', title: 'Urdu Funny Videos and Comedy Clips | MiniGiggles',
    about: 'Hundreds of Urdu funny videos in one place: jokes, comebacks, family scenes and poetry. Short comedy clips in simple, everyday Urdu.',
    intro: 'Simple, everyday Urdu, the way people speak at home. This is our largest collection, so there is always one you have not seen.',
    more: 'The titles are written in Roman Urdu, so you can read them without Urdu script. Use the sort buttons to begin with the shortest clips, or let “Surprise me” choose.',
    tags: 'urducomedy', broad: true },
  { slug: 'punjabi', tag: 'PunjabiComedy', name: 'Punjabi Comedy', kind: 'Punjabi comedy', heading: 'Punjabi Comedy Videos', title: 'Punjabi Comedy and Funny Videos | MiniGiggles',
    about: 'Punjabi comedy in short videos: quick replies, big attitude and jokes that only sound right in Punjabi. Free funny clips from MiniGiggles.',
    intro: 'Some jokes only work in Punjabi. These videos have the short replies, the warnings and the good mornings that sound best that way.',
    more: 'Listen for “Tainu ki, mainu ki”, a question about Lahore, Multan and Kasur, and a small wrestler with a very big warning.',
    tags: 'punjabicomedy', words: 'punjabi' },
  { slug: 'husband-wife', tag: 'MianBiwi', name: 'Husband & Wife Comedy', kind: 'husband and wife comedy', heading: 'Husband and Wife Comedy', title: 'Husband and Wife Comedy, Mian Biwi Jokes | MiniGiggles',
    about: 'Husband and wife comedy in short videos: everyday mian biwi jokes about chai, phones, money and who is right. Funny Urdu clips for every couple.',
    intro: 'It starts with a cup of chai and ends with the whole family being discussed. These are the small everyday arguments of a husband and wife.',
    more: 'Expect misunderstandings on the phone, very obedient husbands with something to hide, and wives who hear everything. All of it is in fun.',
    tags: 'mianbiwi', words: 'biwi shohar' },
  { slug: 'family', tag: 'DesiFamily', name: 'Family Comedy', kind: 'family comedy', heading: 'Family Comedy Videos', title: 'Family Comedy: Funny Desi Family Videos | MiniGiggles',
    about: 'Family comedy shorts about Ammi, Abbu, bhai behan, Phuppo and all the rishtedar. Funny, relatable videos in Urdu that feel like home.',
    intro: 'Ammi, Abbu, brothers, sisters and all the relatives who ask too many questions. This is life at home, where no secret is safe.',
    more: 'Brothers and sisters fight over chocolate, Phuppo has an opinion, and someone says exactly the wrong thing in front of everyone.',
    tags: 'desifamily desiammi desiabbu bhaibehan phuppo nanikaghar', words: 'ammi abbu phuppo dadi nani behan rishtedar rishtedaron' },
  { slug: 'cute-kids', tag: 'CuteKids', name: 'Funny Kids', kind: 'funny kids', heading: 'Funny Kids Videos', title: 'Funny Kids Videos and Cute Cartoon Kids | MiniGiggles',
    about: 'Funny kids videos with cartoon characters: sweet questions, small complaints, big attitude and innocent duas. Short AI-made clips in Urdu.',
    intro: 'Sweet questions, small complaints and duas that only a child would think of. These are our gentlest videos.',
    more: 'All the children here are cartoon characters made with AI, not real people. The videos are good for a smile more than a loud laugh.',
    tags: 'cutekids masoomdua kidscomedy attitudekids sharartibachay kidsstandup' },
  { slug: 'animals', tag: 'FunnyAnimals', name: 'Funny Animals', kind: 'funny animal', heading: 'Funny Animal Videos', title: 'Funny Animal Videos and Cartoons | MiniGiggles',
    about: 'Funny animal videos: a noisy machhar, a hungry bakri, a proud murghi and more. Short animated comedy in Urdu, each only a few seconds long.',
    intro: 'A machhar that sings all night, a bakri that eats the flowers and a murghi that at least gives eggs. Animals cause most of the trouble here.',
    more: 'Mosquitoes get the most jokes, because everybody knows that sound at two in the morning. Dogs, goats, hens and monkeys have their turn too.',
    tags: 'funnyanimals', words: 'machhar bakri bakra murghi billi kutta kuttay kutte' },
  { slug: 'friends', tag: 'Dosti', name: 'Friends Comedy', kind: 'friends comedy', heading: 'Friends Comedy Videos', title: 'Friends Comedy and Funny Dosti Videos | MiniGiggles',
    about: 'Friends comedy in short Urdu videos, about the dost who jokes, fights, eats your food and is still there when you need them.',
    intro: 'The friend who fights with you, eats with you and still turns up when things go wrong. Some of these are jokes and some are simply sweet.',
    more: 'Every group has one friend who fits one of these videos. Use the share buttons on the video page to send it to them.',
    tags: 'dosti dosticomedy', words: 'dost dosti doston' },
  { slug: 'school', tag: 'SchoolLife', name: 'School Comedy', kind: 'school comedy', heading: 'School Comedy Videos', title: 'School Comedy: Funny Teacher and Student Videos',
    about: 'School comedy in short videos: homework excuses, surprising answers in class and teachers who cannot stop laughing. Funny Urdu clips.',
    intro: 'The teacher asks a simple question and the answer makes the whole class laugh. Homework, exams and the best excuses for not doing either.',
    more: 'You will meet the student who prays for homework that does itself, the class that cannot stay serious, and a few teachers who lose the argument.',
    tags: 'schoollife examresult', words: 'school teacher homework exam exams college ustaad' },
  { slug: 'shayari', tag: 'FunnyShayari', name: 'Funny Shayari', kind: 'funny shayari', heading: 'Funny Shayari Videos', title: 'Funny Shayari Videos in Urdu | MiniGiggles',
    about: 'Funny shayari in short Urdu videos. Small poets, big feelings and verses about chai, love and daal roti. Wah wah is allowed.',
    intro: 'Poets with very big feelings. Here the shayari begins seriously and then turns to chai, daal roti or a broken heart.',
    more: 'You will find a comic mushaira, a few heartbroken poets and old rhymes with new endings.',
    tags: 'funnyshayari', words: 'shayari shayar shayara mushaira ghazal' },
  { slug: 'wedding', tag: 'DesiShadi', name: 'Wedding Comedy', kind: 'wedding comedy', heading: 'Wedding Comedy Videos', title: 'Wedding Comedy: Funny Shadi and Rishta Videos',
    about: 'Wedding comedy in Urdu: nervous dulhas, hungry guests and rishta visits that go wrong. Short, funny shadi videos from MiniGiggles.',
    intro: 'The guests have come about a rishta, but someone is only looking at the samosay. Proposals, weddings and everything that goes wrong on the way.',
    more: 'There are nervous dulhas, very direct questions, and mothers who always have the last word. If you have ever sat through a rishta visit, you will know these scenes.',
    tags: 'desishadi rishtacomedy', words: 'shadi rishta rishte dulha dulhan nikah walima' },
  { slug: 'comebacks', tag: 'HazirJawabi', name: 'Funny Dialogues', kind: 'funny dialogue', heading: 'Funny Dialogues and Comebacks', title: 'Funny Dialogues and Comebacks in Urdu | MiniGiggles',
    about: 'Funny dialogues in Urdu with a quick answer for everything. A big collection of short hazir jawabi videos to watch and share.',
    intro: 'Ask anything and the answer comes before you finish. This is hazir jawabi: quick replies that leave the other person with nothing to say.',
    more: 'This is one of our biggest collections. Many of these lines are short enough to remember and use yourself.',
    tags: 'hazirjawabi funnytaqreer', words: 'dialogue dialogues' },
  { slug: 'animated', tag: 'CartoonComedy', name: 'Animated Comedy', kind: 'animated comedy', heading: 'Animated Comedy Videos', title: 'Animated Comedy and 3D Cartoon Videos | MiniGiggles',
    about: 'Animated comedy with 3D cartoon characters: drama queens, angry faces, police, courtrooms and film scenes. Short, funny videos in Urdu.',
    intro: 'Raised eyebrows, loud sighs and exits worthy of a film. These 3D cartoon characters never do anything quietly.',
    more: 'Look for the drama queens, the very strict policeman, the courtroom where nobody listens, and a robot that takes everything literally.',
    tags: 'cartooncomedy animatedcomedy dramaqueen gussa filmycomedy policecomedy courtcomedy robotcomedy breakingnewscomedy', broad: true },
  { slug: 'everyday', tag: 'LifeHumor', name: 'Everyday Humor', kind: 'relatable comedy', heading: 'Everyday Humor and Relatable Comedy', title: 'Relatable Comedy and Everyday Humor | MiniGiggles',
    about: 'Relatable comedy about ordinary days: too little sleep, too much work, cold mornings, diets that start tomorrow. Short, funny Urdu videos.',
    intro: 'The alarm rings, the diet starts tomorrow and somebody has used all the hot water. These videos are about ordinary days.',
    more: 'Nothing special happens here, and that is the joke. Send one to the person it describes.',
    tags: 'lifehumor lifelessons neendlovers weekendvibes goodmorning weightlossjokes garmikamausam sardiyan barish nahanamana gharkekaam jobinterview', words: 'neend office', broad: true },
  { slug: 'food', tag: 'FoodComedy', name: 'Food Comedy', kind: 'food comedy', heading: 'Food and Chai Comedy', title: 'Food Comedy: Funny Chai and Biryani Videos | MiniGiggles',
    about: 'Food comedy in Urdu about chai, biryani, samosay, pizza and gol gappay. Short, funny videos for everyone who is always hungry.',
    intro: 'Chai at every hour, a roti that did not come out round, and a friend who never shares the packet. For people who think about food all day.',
    more: 'Look for the chai lovers, the ice cream bill that scares everyone, and the fridge that is opened again and again although nothing new is inside.',
    tags: 'foodcomedy foodiekids chailovers golgappay pizzalovers samosalovers biryanilovers', words: 'chai biryani samosa samosay samosas pizza pulao golgappay' },
  { slug: 'doctor', tag: 'DoctorPatientJokes', name: 'Doctor Jokes', kind: 'doctor comedy', heading: 'Doctor and Patient Jokes', title: 'Doctor Jokes: Funny Doctor and Patient Videos',
    about: 'Funny doctor and patient jokes in Urdu as short videos: strange illnesses, stranger advice and patients with an answer for everything.',
    intro: 'The doctor asks one small question, and the patient’s answer changes everything. Strange illnesses, odd advice and a medicine bottle nobody opened.',
    more: 'These are jokes, not medical advice. For a real illness, please see a real doctor.',
    tags: 'doctorpatientjokes', words: 'doctor mareez hospital dawa' },
  { slug: 'songs-dance', tag: 'FunnySongs', name: 'Songs & Dance', kind: 'funny song and dance', heading: 'Funny Songs and Dance Videos', title: 'Funny Songs, Qawwali and Dance Videos | MiniGiggles',
    about: 'Funny songs and dance videos: comic qawwali, birthday dances and a desi Twinkle Twinkle. Short animated clips in Urdu and Punjabi.',
    intro: 'Singers, qawwals and a bus that turns into a dance floor. Turn the sound on for these.',
    more: 'Some songs are sweet and some go wrong halfway. There is also a Twinkle Twinkle that does not end the way you learned it.',
    tags: 'funnysongs kidssinging kidsdance kidsqawwali', words: 'dance gaana qawwali qawwals singer' },
  { slug: 'phone', tag: 'MobileLife', name: 'Phones & Selfies', kind: 'phone comedy', heading: 'Mobile Phone and Selfie Comedy', title: 'Funny Mobile Phone and Selfie Videos | MiniGiggles',
    about: 'Funny videos about mobile phones, selfies, WiFi and likes. Short Urdu comedy for everyone who looks at a screen too much.',
    intro: 'Low battery, free WiFi and a photo of vegetables that gets more likes than your selfie. Life with a phone in your hand.',
    more: 'There are jokes about filters, wrong numbers, late replies and people who scroll past without a like.',
    tags: 'mobilelife socialmedialife selfietime', words: 'mobile phone selfie wifi whatsapp facebook battery' },
  { slug: 'money', tag: 'Mehngai', name: 'Money & Shopping', kind: 'money comedy', heading: 'Money, Bills and Shopping Comedy', title: 'Funny Mehngai and Shopping Videos | MiniGiggles',
    about: 'Funny videos about mehngai, bills, petrol and shopping. Short Urdu comedy for anyone whose pocket is empty before the month ends.',
    intro: 'Gol gappay or petrol? When money is short, every choice is hard. A laugh about bills, prices and shopkeepers.',
    more: 'The electricity bill, the price of petrol and the friend who wants pizza but never pays: they are all here.',
    tags: 'mehngai bijlikabill petrolprice shoppingtime', words: 'mehngai bill petrol paise paison shopping' },
  { slug: 'makeup', tag: 'MakeupComedy', name: 'Makeup & Beauty', kind: 'makeup comedy', heading: 'Makeup and Beauty Comedy', title: 'Funny Makeup and Beauty Videos | MiniGiggles',
    about: 'Funny videos about makeup, beauty tips, mirrors and parlour bills. Short Urdu comedy about getting ready and what happens next.',
    intro: 'Three hours to get ready, and then there is nowhere to go. Makeup, mirrors and beauty tips that go too far.',
    more: 'See the parlour bill, the profile picture that looks like someone else, and the mirror that is asked for its opinion.',
    tags: 'makeupcomedy', words: 'makeup parlour sheeshe surma' }
];
// Filled by views instead of hashtags (see ranks in public.ts), so no video is put in it by hand.
export const trending: Topic = { slug: 'trending', tag: '', name: 'Trending Videos', kind: 'trending comedy', heading: 'Trending Comedy Shorts', title: 'Trending Funny Videos and Viral Shorts | MiniGiggles',
    about: 'The funny videos people are watching most right now on MiniGiggles: new comedy shorts and viral reels, ordered by real views.',
    intro: 'New videos that are being watched the most right now. The order comes from real views and changes by itself.',
    more: 'A video counts as trending while it is new and people keep watching it. Older favourites are under “Popular AI Comedy Videos” on the home page.',
    tags: '' };
export const everyTopic = [trending, ...topics];
const sets = new Map(topics.map(t => [t.slug, { tags: new Set(t.tags.split(' ')), words: new Set(t.words?.split(' ')) }]));
type Film = { title: string; description: string };
export function topicsOf(video: Film) {
  const all = (video.title + ' ' + video.description).toLowerCase();
  const tags = all.match(/#[\p{L}\p{N}_]+/gu)?.map(t => t.slice(1)) || [], words = video.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const own = topics.filter(({ slug }) => {
    const own = sets.get(slug)!;
    return tags.some(t => own.tags.has(t)) || words.some(w => own.words.has(w));
  });
  return [...own.filter(t => !t.broad), ...own.filter(t => t.broad)];
}
export const inTopic = <T extends Film>(topic: Topic, videos: T[]) => videos.filter(v => topicsOf(v).includes(topic));
export const topicAt = (path: string) => everyTopic.find(t => 'topic/' + t.slug === path.replace(/^\/|\/$/g, ''));
// Which hashtags of a text put it in this topic.
export const tagsOf = (topic: Topic, text: string) => (text.match(/#[\p{L}\p{N}_]+/gu) || []).filter(t => sets.get(topic.slug)!.tags.has(t.slice(1).toLowerCase()));
