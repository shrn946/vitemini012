// The topic pages: /topic/food and so on. A video belongs to a topic by its hashtags, or by a clear word in its title.
// Used by the website, the server's own pages and the sitemap, so a new topic only has to be added here.
// `tag` is the hashtag that the upload form writes; `tags` are all that count.
export type Topic = { slug: string; tag: string; name: string; heading: string; title: string; about: string; intro: string; more: string; tags: string; words?: string };
export const topics: Topic[] = [
  { slug: 'food', tag: 'FoodieKids', name: 'Food and chai', heading: 'Funny food and chai cartoons', title: 'Funny Food and Chai Cartoons in Urdu | MiniGiggles',
    about: 'Funny Urdu cartoon videos about chai, biryani, samosay, pizza and gol gappay. Short AI-made clips for everyone who is always hungry.',
    intro: 'Chai at every hour, a roti that did not come out round, and a friend who never shares the packet. These cartoons are for people who think about food all day.',
    more: 'Look for the chai lovers, the ice cream bill that scares everyone, and the fridge that is opened again and again although nothing new is inside. The jokes are in simple Urdu, with a little Punjabi.',
    tags: 'foodiekids chailovers golgappay pizzalovers samosalovers biryanilovers', words: 'chai biryani samosa samosay samosas pizza pulao golgappay' },
  { slug: 'animals', tag: 'FunnyAnimals', name: 'Animals', heading: 'Funny animal cartoons', title: 'Funny Animal Cartoons in Urdu | MiniGiggles',
    about: 'Funny animal cartoon videos in Urdu: noisy machhar, a hungry bakri, a proud murghi and more. Short AI-made clips, each only a few seconds long.',
    intro: 'A machhar that sings all night, a bakri that eats the flowers and a murghi that at least gives eggs. Animals cause most of the trouble in these short cartoons.',
    more: 'Mosquitoes get the most jokes here, because everybody knows that sound at two in the morning. Dogs, goats, hens and monkeys have their turn too.',
    tags: 'funnyanimals', words: 'machhar bakri bakra murghi billi kutta kuttay kutte' },
  { slug: 'school', tag: 'SchoolLife', name: 'School', heading: 'Funny school cartoons', title: 'Funny School and Teacher Cartoons in Urdu | MiniGiggles',
    about: 'Funny school cartoons in Urdu: homework excuses, surprising answers in class and teachers who cannot stop laughing. Short AI-made videos.',
    intro: 'The teacher asks a simple question and the answer makes the whole class laugh. These cartoons are about homework, exams and the best excuses for not doing either.',
    more: 'You will meet the student who prays for homework that does itself, the class that cannot stay serious, and a few teachers who lose the argument.',
    tags: 'schoollife examresult', words: 'school teacher homework exam exams college ustaad' },
  { slug: 'doctor', tag: 'DoctorPatientJokes', name: 'Doctor and patient', heading: 'Funny doctor and patient cartoons', title: 'Funny Doctor and Patient Cartoons in Urdu | MiniGiggles',
    about: 'Funny doctor and patient jokes in Urdu as short cartoon videos: strange illnesses, stranger advice and patients with an answer for everything.',
    intro: 'The doctor asks one small question, and the patient’s answer changes everything. Here are the strange illnesses, the odd advice and the medicine bottle nobody opened.',
    more: 'These are jokes, not medical advice. For a real illness, please see a real doctor.',
    tags: 'doctorpatientjokes', words: 'doctor mareez hospital dawa' },
  { slug: 'wedding', tag: 'DesiShadi', name: 'Shadi and rishta', heading: 'Funny shadi and rishta cartoons', title: 'Funny Shadi and Rishta Cartoons in Urdu | MiniGiggles',
    about: 'Funny shadi and rishta cartoon videos in Urdu: nervous dulhas, hungry guests and proposals that go wrong. Short AI-made desi wedding comedy.',
    intro: 'The guests have come about a rishta, but someone is only looking at the samosay. These cartoons are about proposals, weddings and everything that goes wrong on the way.',
    more: 'There are nervous dulhas, very direct questions, and mothers who always have the last word. If you have ever sat through a rishta visit, you will know these scenes.',
    tags: 'desishadi rishtacomedy', words: 'shadi rishta rishte dulha dulhan nikah walima' },
  { slug: 'husband-wife', tag: 'MianBiwi', name: 'Mian biwi', heading: 'Funny mian biwi cartoons', title: 'Funny Mian Biwi Jokes and Cartoons | MiniGiggles',
    about: 'Funny husband and wife jokes in Urdu as short cartoon videos. Everyday mian biwi nok jhok about chai, phones and who is right.',
    intro: 'It starts with a cup of chai and ends with the whole family being discussed. These are the small everyday arguments of a husband and wife, told as cartoons.',
    more: 'Expect misunderstandings on the phone, very obedient husbands with something to hide, and wives who hear everything. All of it is in fun.',
    tags: 'mianbiwi', words: 'biwi shohar' },
  { slug: 'family', tag: 'DesiFamily', name: 'Family', heading: 'Funny desi family cartoons', title: 'Funny Desi Family Cartoons in Urdu | MiniGiggles',
    about: 'Funny desi family cartoon videos: Ammi, Abbu, bhai behan, phuppo and all the rishtedar. Short Urdu comedy that feels like home.',
    intro: 'Ammi, Abbu, brothers, sisters and all the relatives who ask too many questions. These cartoons are about life at home, where children tell every secret.',
    more: 'Brothers and sisters fight over chocolate, Phuppo has an opinion, and a small child says exactly the wrong thing in front of everyone.',
    tags: 'desifamily desiammi desiabbu bhaibehan phuppo nanikaghar', words: 'ammi abbu phuppo dadi nani behan rishtedar rishtedaron' },
  { slug: 'comebacks', tag: 'HazirJawabi', name: 'Funny comebacks', heading: 'Funny comebacks and hazir jawabi', title: 'Funny Comebacks and Hazir Jawabi in Urdu | MiniGiggles',
    about: 'Funny comebacks in Urdu: cartoon children with a quick answer for everything. A big collection of short hazir jawabi videos.',
    intro: 'Ask these children anything and the answer comes before you finish. This is hazir jawabi: quick replies that leave the other person with nothing to say.',
    more: 'This is one of our biggest collections. Many of these answers are short enough to remember and use yourself.',
    tags: 'hazirjawabi' },
  { slug: 'songs-dance', tag: 'KidsSinging', name: 'Songs and dance', heading: 'Funny songs and dance cartoons', title: 'Funny Songs and Dance Cartoons in Urdu | MiniGiggles',
    about: 'Cartoon children singing and dancing: little qawwals, birthday dances and a desi Twinkle Twinkle. Short AI-made videos in Urdu and Punjabi.',
    intro: 'Little singers, little qawwals and a bus that turns into a dance floor. Turn the sound on for these cartoons.',
    more: 'Some songs are sweet and some go wrong halfway. There is also a Twinkle Twinkle that does not end the way you learned it.',
    tags: 'kidssinging kidsdance kidsqawwali', words: 'dance gaana qawwali qawwals singer' },
  { slug: 'shayari', tag: 'FunnyShayari', name: 'Funny shayari', heading: 'Funny shayari cartoons', title: 'Funny Urdu Shayari Cartoon Videos | MiniGiggles',
    about: 'Funny Urdu shayari in short cartoon videos. Small poets, big feelings and verses about chai, love and daal roti.',
    intro: 'Small poets with very big feelings. In these cartoons the shayari begins seriously and then turns to chai, daal roti or a broken heart.',
    more: 'You will find a children’s mushaira, a few heartbroken poets and old nursery rhymes with new endings. Wah wah is allowed.',
    tags: 'funnyshayari', words: 'shayari shayar shayara mushaira ghazal' },
  { slug: 'friends', tag: 'Dosti', name: 'Friends', heading: 'Funny friendship cartoons', title: 'Funny Dosti and Friendship Cartoons in Urdu | MiniGiggles',
    about: 'Funny and sweet dosti cartoon videos in Urdu, about the friend who jokes, fights, eats your food and is still there when you need them.',
    intro: 'The friend who fights with you, eats with you and still turns up when things go wrong. Some of these cartoons are jokes and some are simply sweet.',
    more: 'Every group has one friend who fits one of these videos. Use the share buttons on the video page to send it to them.',
    tags: 'dosti dosticomedy', words: 'dost dosti doston' },
  { slug: 'phone', tag: 'MobileLife', name: 'Phones and selfies', heading: 'Funny mobile phone and selfie cartoons', title: 'Funny Mobile and Selfie Cartoons in Urdu | MiniGiggles',
    about: 'Funny cartoon videos about mobile phones, selfies, WiFi and likes. Short Urdu comedy for everyone who looks at a screen too much.',
    intro: 'Low battery, free WiFi and a photo of vegetables that gets more likes than your selfie. These cartoons are about life with a phone in your hand.',
    more: 'There are jokes about filters, wrong numbers, late replies and people who scroll past without a like.',
    tags: 'mobilelife socialmedialife selfietime', words: 'mobile phone selfie wifi whatsapp facebook battery' },
  { slug: 'cute-kids', tag: 'CuteKids', name: 'Cute kids', heading: 'Cute cartoon kids', title: 'Cute Cartoon Kids Videos in Urdu | MiniGiggles',
    about: 'Cute cartoon kids with sweet questions, small complaints and innocent duas. Short AI-made Urdu videos that make you smile.',
    intro: 'Sweet questions, small complaints and duas that only a child would think of. These are our gentlest cartoons.',
    more: 'All the children here are cartoon characters made with AI, not real people. The videos are good for a smile more than a loud laugh.',
    tags: 'cutekids masoomdua' },
  { slug: 'money', tag: 'Mehngai', name: 'Money and mehngai', heading: 'Funny mehngai and shopping cartoons', title: 'Funny Mehngai and Shopping Cartoons in Urdu | MiniGiggles',
    about: 'Funny cartoon videos about mehngai, bills, petrol and shopping. Short Urdu comedy for anyone whose pocket is empty before the month ends.',
    intro: 'Gol gappay or petrol? When money is short, every choice is hard. These cartoons laugh at bills, prices and shopkeepers.',
    more: 'The electricity bill, the price of petrol and the friend who wants pizza but never pays: they are all here.',
    tags: 'mehngai bijlikabill petrolprice shoppingtime', words: 'mehngai bill petrol paise paison shopping' },
  { slug: 'makeup', tag: 'MakeupComedy', name: 'Makeup and beauty', heading: 'Funny makeup and beauty cartoons', title: 'Funny Makeup and Beauty Cartoons in Urdu | MiniGiggles',
    about: 'Funny cartoon videos about makeup, beauty tips, mirrors and parlour bills. Short Urdu comedy about getting ready and what happens next.',
    intro: 'Three hours to get ready, and then there is nowhere to go. These cartoons are about makeup, mirrors and beauty tips that go too far.',
    more: 'See the parlour bill, the profile picture that looks like someone else, and the child who is sure that the mirror agrees.',
    tags: 'makeupcomedy', words: 'makeup parlour sheeshe surma' },
  { slug: 'punjabi', tag: 'PunjabiComedy', name: 'Punjabi', heading: 'Funny Punjabi cartoons', title: 'Funny Punjabi Cartoon Videos | MiniGiggles',
    about: 'Funny Punjabi cartoon videos with little characters and big attitude. Short AI-made comedy clips in Punjabi.',
    intro: 'Some jokes only work in Punjabi. These cartoons have the short replies, the warnings and the good mornings that sound best that way.',
    more: 'Listen for “Tainu ki, mainu ki”, a question about Lahore, Multan and Kasur, and a small wrestler with a very big warning.',
    tags: 'punjabicomedy', words: 'punjabi' }
];
const sets = new Map(topics.map(t => [t.slug, { tags: new Set(t.tags.split(' ')), words: new Set(t.words?.split(' ')) }]));
type Film = { title: string; description: string };
export function topicsOf(video: Film) {
  const all = (video.title + ' ' + video.description).toLowerCase();
  const tags = all.match(/#[\p{L}\p{N}_]+/gu)?.map(t => t.slice(1)) || [], words = video.title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  return topics.filter(({ slug }) => {
    const own = sets.get(slug)!;
    return tags.some(t => own.tags.has(t)) || words.some(w => own.words.has(w));
  });
}
export const inTopic = <T extends Film>(topic: Topic, videos: T[]) => videos.filter(v => topicsOf(v).includes(topic));
export const topicAt = (path: string) => topics.find(t => 'topic/' + t.slug === path.replace(/^\/|\/$/g, ''));
// Which hashtags of a text put it in this topic.
export const tagsOf = (topic: Topic, text: string) => (text.match(/#[\p{L}\p{N}_]+/gu) || []).filter(t => sets.get(topic.slug)!.tags.has(t.slice(1).toLowerCase()));
