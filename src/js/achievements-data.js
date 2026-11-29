// Achievement list. Each achievement unlocks once and sends the player an email.
// cond: every key must be met. See tests/achievements-check.mjs for the allowed keys.
//
// Recurring senders:
//   ByteTime Support          polite helpdesk, earnest, a little baffled by its own OS
//   Dot (next door)           warm neighbor, hears your fan through the wall, has a cat named Biscuit
//   Gus (Network Admin)       terse admin for the block's network, watches the traffic graph, signs "Gus."
//   Pip (OS Team)             cheerful OS developer who names the versions after sweets, always snacking
//   Rex (across the street)   competitive rival neighbor, always "slightly ahead", never actually ahead
import { KB, MB, GB } from './data.js';

const TB = GB * 1024;
const PB = TB * 1024;
const EB = PB * 1024;
const ZB = EB * 1024;
const YB = ZB * 1024;
const HOUR = 3600;

const SUP = 'ByteTime Support';
const DOT = 'Dot (next door)';
const GUS = 'Gus (Network Admin)';
const PIP = 'Pip (OS Team)';
const REX = 'Rex (across the street)';

export const ACHIEVEMENT_CATEGORIES = {
  bytes: 'Data processed',
  rate: 'Output',
  clicks: 'Clicking',
  programs: 'Programs',
  upgrades: 'Upgrades',
  prestige: 'Reinstalls and upgrades',
  apps: 'Apps and habits',
  secret: 'Secret',
};

function ach(id, cat, name, desc, cond, from, subject, body, hidden = false) {
  return { id, cat, name, desc, cond, hidden, mail: { from, subject, body } };
}

export const ACHIEVEMENTS = [
  // ------------------------------------------------------------ Data processed
  ach('bytes_1kb', 'bytes', 'Short Story', 'Process 1 KB of data in total.', { totalLifetime: KB },
    SUP, 'Your first achievement', [
      'Congratulations! You just earned your first achievement. Achievements are small gold stars that arrive in your inbox. They do nothing, and they mean everything.',
      'One kilobyte is about the length of a very short story. Ours is about a computer that would not stop working.',
    ]),
  ach('bytes_1mb', 'bytes', 'Mega Deal', 'Process 1 MB of data in total.', { totalLifetime: MB },
    DOT, 'a whole megabyte', [
      'Support sent a newsletter to the whole street saying someone hit a megabyte. I knew it was you right away.',
      'Your fan does a little victory hum now. Biscuit sits by the wall and listens to it.',
    ]),
  ach('bytes_1gb', 'bytes', 'Gigabite', 'Process 1 GB of data in total.', { totalLifetime: GB },
    PIP, 'Thank you for the cake', [
      'Hi! I am Pip from the ByteTime OS team. I am the one who names the versions after sweets.',
      'Your machine just crossed one gigabyte. I had promised the office a cake for the first gigabyte on our dashboard, so, technically, you bought us cake. It was lemon. It was great.',
    ]),
  ach('bytes_1tb', 'bytes', 'Tera Misu', 'Process 1 TB of data in total.', { totalLifetime: TB },
    PIP, 'A terabyte, layered with care', [
      'One terabyte! I celebrated with a slice of tiramisu, which is the terabyte of desserts: many layers, very dense, impossible to stop at one.',
      'Fun fact: a terabyte would fill more than seven hundred thousand floppy disks. Please do not try to check.',
    ]),
  ach('bytes_1pb', 'bytes', 'Peta Bread', 'Process 1 PB of data in total.', { totalLifetime: PB },
    DOT, 'i baked you something', [
      'One petabyte. I had to look up what that means. The answer was "a lot", which I already knew from the wall being warm.',
      'I baked flatbread to celebrate. I am calling it peta bread. It is on your doorstep. Biscuit licked one corner, sorry.',
    ]),
  ach('bytes_1eb', 'bytes', 'Extra Sprinkles', 'Process 1 EB of data in total.', { totalLifetime: EB },
    REX, 'ok, an exabyte', [
      'Dot told me you passed an exabyte. I am not impressed. I am, however, typing this very slowly so my hands stop shaking.',
      'For the record, my machine is also very close to an exabyte. Very close. In spirit.',
    ]),
  ach('bytes_1zb', 'bytes', 'Zettabyte Zeppelin', 'Process 1 ZB of data in total.', { totalLifetime: ZB },
    GUS, 'Graph update', [
      'You passed a zettabyte. The graph does not go that high, so I taped a second graph on top of the first one.',
      'The tape is holding. For now. Gus.',
    ]),
  ach('bytes_1yb', 'bytes', 'Yotta Yotta Yotta', 'Process 1 YB of data in total.', { totalLifetime: YB },
    PIP, 'The biggest word we have', [
      'A yottabyte! That is the biggest unit our number display knows. When we wrote it, we said nobody would ever get here. We said it while laughing. We are not laughing now. Well, a little.',
      'I made a cake with one candle for every unit from B to YB. That is nine candles. It looked like a very small birthday.',
    ]),
  ach('bytes_overflow', 'bytes', 'Out of Units', 'Process 1024 YB of data in total.', { totalLifetime: YB * 1024 },
    SUP, 'We have run out of words for your number', [
      'Our display has officially run out of unit names for the amount of data you have processed. It will now use scientific notation, which is what numbers wear when they go to a fancy party.',
      'Please keep going. Or do not. Honestly, we are just happy to be here.',
    ]),
  ach('bytes_install_1tb', 'bytes', 'One-Install Wonder', 'Process 1 TB of data in a single install.', { lifetime: TB },
    SUP, 'One install, one terabyte', [
      'You processed a full terabyte without reinstalling once. Our engineers call this "leaving it alone", and they recommend it for almost everything.',
      'Patience is a virtue. So is Firmware. You will have to choose eventually.',
    ]),

  // ------------------------------------------------------------ Output
  ach('rate_1b', 'rate', 'Drip Feed', 'Reach 1 B/s of output.', { rate: 1 },
    SUP, 'Your programs are working without you', [
      'Good news: your machine now makes one byte every second, all by itself.',
      'At this speed, a floppy disk would be full in about two and a half weeks. We believe in you, and also in buying more programs.',
    ]),
  ach('rate_1kb', 'rate', 'Dial-Up Speed', 'Reach 1 KB/s of output.', { rate: KB },
    DOT, 'is that a modem?', [
      'I heard a high whistle through the wall and thought someone was dialing in to the internet. It was just your fan reaching a new note.',
      'One kilobyte per second, Support says. Biscuit likes this note better than the last one.',
    ]),
  ach('rate_1mb', 'rate', 'Broadband Baby', 'Reach 1 MB/s of output.', { rate: MB },
    REX, 'welcome to the big leagues, I guess', [
      'Hey. Rex here, from across the street. Dot says your machine does a megabyte per second now. Cute.',
      'Mine does about that. Slightly more. It is hard to measure because mine is so fast. Anyway, see you around, neighbor.',
    ]),
  ach('rate_1gb', 'rate', 'Fire Hose', 'Reach 1 GB/s of output.', { rate: GB },
    GUS, 'Your traffic', [
      'One gigabyte per second. The router for our block now has its own desk fan. I bought it with my own money.',
      'Keep it under a terabyte per second and we will stay friends. Gus.',
    ]),
  ach('rate_1tb', 'rate', 'Sugar Rush', 'Reach 1 TB/s of output.', { rate: TB },
    GUS, 'Re: Your traffic', [
      'I said keep it under a terabyte per second. You did not. The desk fan has a desk fan now.',
      'I am not angry. I am just going to stand next to the router for a while. Gus.',
    ]),
  ach('rate_1pb', 'rate', 'Ludicrous Bitrate', 'Reach 1 PB/s of output.', { rate: PB },
    REX, 'fine', [
      'A petabyte per second. Fine. You win this one.',
      'I want it known that I am only giving up because my machine is in the shop. It is getting a cup holder installed. A fast cup holder.',
    ]),
  ach('rate_1eb', 'rate', 'Sweet Singularity', 'Reach 1 EB/s of output.', { rate: EB },
    PIP, 'Is your machine okay?', [
      'One exabyte every second! Our monitoring dashboard turned a color we did not know it had. We named the color "strawberry panic".',
      'We have no notes. Please keep doing whatever this is, and maybe prop the back door open for the heat.',
    ]),

  // ------------------------------------------------------------ Clicking
  ach('clicks_100', 'clicks', 'Warm-Up Fingers', 'Click the Process button 100 times.', { clicks: 100 },
    SUP, 'About the Process button', [
      'Our records show the Process button has been pressed 100 times.',
      'The button is fine. It asked us to tell you it is fine. It is a very brave button.',
    ]),
  ach('clicks_2500', 'clicks', 'Tiny Woodpecker', 'Click the Process button 2,500 times.', { clicks: 2500 },
    DOT, 'what is that tapping', [
      'Along with the fan, I can now hear clicking. Lots of clicking. It sounds like a tiny woodpecker lives in your house.',
      'If it is a real woodpecker, please let me know. Biscuit has questions.',
    ]),
  ach('clicks_10000', 'clicks', 'Mouse Marathon', 'Click the Process button 10,000 times.', { clicks: 10000 },
    REX, '10,000 clicks? amateur', [
      'Ten thousand clicks. I respect the effort. I do not click, personally. My mouse clicks itself out of respect.',
      'Do not tell Support that. I do not think it is allowed.',
    ]),
  ach('clicks_50000', 'clicks', 'Carpal Tunnel Vision', 'Click the Process button 50,000 times.', { clicks: 50000 },
    SUP, 'A gift for your wrist', [
      'Fifty thousand clicks. Out of concern, we have mailed you a free wrist cushion. It is shaped like a cinnamon roll. It is not a cinnamon roll. Please do not eat it.',
      'Remember: programs work while you rest. Your index finger also deserves a holiday.',
    ]),
  ach('clicks_100000', 'clicks', 'Six-Figure Finger', 'Click the Process button 100,000 times.', { clicks: 100000 },
    PIP, 'A hundred thousand clicks!', [
      'Someone in the office printed your click count and pinned it to the fridge, right next to the snack schedule.',
      'That is the highest honor we have. The fridge is very important to us.',
    ]),
  ach('clickbytes_1gb', 'clicks', 'Artisanal Gigabyte', 'Earn 1 GB from clicking the Process button.', { clickBytes: GB },
    PIP, 'Small batch, hand clicked', [
      'One gigabyte, made entirely by hand. In the sweets world we call this artisanal, and we charge three times as much for it.',
      'I would like to put your gigabyte in a little paper wrapper and sell it at the farmers market. Is that okay? Please say yes.',
    ]),
  ach('clickbytes_1tb', 'clicks', 'Hand-Churned Terabyte', 'Earn 1 TB from clicking the Process button.', { clickBytes: TB },
    GUS, 'Manual traffic', [
      'One terabyte from button presses alone. I checked the logs twice. Each click shows up as a little bump on my graph.',
      'Bump. Bump. Bump. I hear them in my sleep now. Gus.',
    ]),

  ach('clickbytes_1pb', 'clicks', 'Click Heard Round the Block', 'Earn 1 PB from clicking the Process button.', { clickBytes: PB },
    DOT, 'you made that yourself?', [
      'Support says you have made a whole petabyte just by clicking. Like knitting, but for data. You have basically knitted a sweater for the moon.',
      'I am going to tell everyone on the street. Well, I will tell Biscuit, and Biscuit will tell nobody.',
    ]),

  // ------------------------------------------------------------ Programs
  ach('textpad_1', 'programs', 'Dear Diary', 'Own 1 Text Pad.', { owned: ['textpad', 1] },
    SUP, 'Text Pad is up and typing', [
      'Your first program is installed. Text Pad types out bytes one keystroke at a time, which sounds slow because it is.',
      'Programs keep working even when you are not clicking. Buy more and they will type together, like a very small orchestra of keyboards.',
    ]),
  ach('textpad_50', 'programs', 'Typing Pool', 'Own 50 Text Pads.', { owned: ['textpad', 50] },
    DOT, 'it sounds like rain', [
      'Is that fifty keyboards? It sounds exactly like rain on a tin roof.',
      'I put a chair by the wall and read a whole book next to it. Very relaxing. Biscuit fell asleep halfway through.',
    ]),
  ach('textpad_100', 'programs', 'Novel by Committee', 'Own 100 Text Pads.', { owned: ['textpad', 100] },
    REX, 'a hundred Text Pads?', [
      'A hundred copies of Text Pad. What are they even writing?',
      'Mine are writing my life story. It is mostly about how fast my computer is. Chapter one is called "Faster Than Yours".',
    ]),
  ach('textpad_150', 'programs', 'Autocorrect Avalanche', 'Own 150 Text Pads.', { owned: ['textpad', 150] },
    SUP, 'A note about spelling', [
      'With 150 copies of Text Pad typing at once, our spell checker has given up and gone home early.',
      'It left a note. The note had three spelling mistakes.',
    ]),
  ach('screensaver_1', 'programs', 'Bounce House', 'Own 1 Screensaver.', { owned: ['screensaver', 1] },
    SUP, 'Screensaver installed', [
      'Your Screensaver is running. On paper, bouncing shapes should not produce any data. And yet, the numbers go up.',
      'Our engineers have stopped asking questions about this. We suggest you do the same.',
    ]),
  ach('screensaver_50', 'programs', 'It Hit the Corner', 'Own 50 Screensavers.', { owned: ['screensaver', 50] },
    DOT, 'it hit the corner', [
      'I watched your Screensavers through the glass for most of the evening. One of the shapes hit the exact corner of the screen.',
      'I screamed. Biscuit left the room. Worth it.',
    ]),
  ach('screensaver_100', 'programs', 'Hypnotic Hundred', 'Own 100 Screensavers.', { owned: ['screensaver', 100] },
    SUP, 'Please look away from the shapes', [
      'You are now running 100 Screensavers. Some users report feeling sleepy, calm, or a sudden urge to buy a lava lamp.',
      'This is normal. Remember to blink every so often.',
    ]),
  ach('screensaver_150', 'programs', 'Bouncing Bonbons', 'Own 150 Screensavers.', { owned: ['screensaver', 150] },
    PIP, 'I helped make those!', [
      'Fun secret: I designed some of the Screensaver shapes. The round ones are sweets. The square ones are also sweets, just shy.',
      'Seeing 150 of them bouncing at once made me so happy that I ate my lunch at ten in the morning.',
    ]),
  ach('mediaplayer_1', 'programs', 'Elevator Music', 'Own 1 Media Player.', { owned: ['mediaplayer', 1] },
    DOT, 'are you in an elevator?', [
      'Hi again, it is Dot. I can hear soft elevator music through the wall now. My cat Biscuit keeps looking up, like we are about to arrive somewhere.',
      'Not complaining. It is better than the fan solo.',
    ]),
  ach('mediaplayer_50', 'programs', 'Shuffle Forever', 'Own 50 Media Players.', { owned: ['mediaplayer', 50] },
    SUP, 'Your playlist is very long', [
      'Fifty Media Players are now streaming at once. Our estimate is that your playlist would take about four hundred years to finish.',
      'Shuffle is on. Repeat is also on. We cannot turn either one off. We tried.',
    ]),
  ach('mediaplayer_100', 'programs', 'Skin Collector', 'Own 100 Media Players.', { owned: ['mediaplayer', 100] },
    REX, 'nice player skins', [
      'Saw your hundred Media Players from my porch. Nice skins. Mine has a skin shaped like a race car with flames on it.',
      'It is not faster because of the flames. It is faster because it is mine.',
    ]),
  ach('mediaplayer_150', 'programs', 'Wall of Sound', 'Own 150 Media Players.', { owned: ['mediaplayer', 150] },
    DOT, 'the wall is singing', [
      'With so many Media Players going, our shared wall hums along with the music now. Sometimes I hum too.',
      'Biscuit has started dancing. I am not sure that is the right word. Swaying, with intent.',
    ]),
  ach('webcrawler_1', 'programs', 'Itsy Bitsy Crawler', 'Own 1 Web Crawler.', { owned: ['webcrawler', 1] },
    GUS, 'Network notice', [
      'This is Gus. I run the network for this block. Someone just started a Web Crawler and my traffic graph twitched.',
      'That someone is you. I am watching the graph. Gus.',
    ]),
  ach('webcrawler_50', 'programs', 'World Wide Wander', 'Own 50 Web Crawlers.', { owned: ['webcrawler', 50] },
    DOT, 'still buffering', [
      'Remember when I asked if you were downloading the entire internet? I have a follow-up question.',
      'Are you downloading it fifty times? My video has been buffering since Tuesday. It is a cooking video. I just want to know how the soup ends.',
    ]),
  ach('webcrawler_100', 'programs', 'Read the Whole Web', 'Own 100 Web Crawlers.', { owned: ['webcrawler', 100] },
    SUP, 'Crawler report', [
      'Your Web Crawlers report that they have now read every page on the web.',
      'Their summary: one recipe for lemon bars, a very long argument about tabs and spaces, and the same cat photo four million times.',
    ]),
  ach('webcrawler_150', 'programs', 'Last Page of the Web', 'Own 150 Web Crawlers.', { owned: ['webcrawler', 150] },
    GUS, 'Re: Network notice', [
      'Still watching the graph. It has stopped twitching. It is now just a solid block of color.',
      'I printed it out and hung it in the hallway. People think it is modern art. Gus.',
    ]),
  ach('compiler_1', 'programs', 'Hello, World', 'Own 1 Compiler.', { owned: ['compiler', 1] },
    SUP, 'Your Compiler said hello', [
      'Your Compiler has finished its first build. The output says hello to the world, which is very polite.',
      'It is now building builds that build more builds. Please do not ask us how this ends.',
    ]),
  ach('compiler_50', 'programs', 'Works on My Machine', 'Own 50 Compilers.', { owned: ['compiler', 50] },
    PIP, 'It compiles!', [
      'Fifty Compilers! On the OS team we have a saying: "it works on my machine". Now it works on your machine fifty times over.',
      'I brought fudge to celebrate. Three people asked if fudge counts as breakfast. It does.',
    ]),
  ach('compiler_100', 'programs', 'Build Succeeded at Last', 'Own 100 Compilers.', { owned: ['compiler', 100] },
    GUS, 'Build traffic', [
      'A hundred Compilers. Your outgoing traffic is mostly progress bars now.',
      'I do not know how progress bars count as data. I am not asking. Gus.',
    ]),
  ach('compiler_150', 'programs', 'Self-Hosting', 'Own 150 Compilers.', { owned: ['compiler', 150] },
    SUP, 'Your Compiler compiled itself', [
      'One of your Compilers just compiled a new Compiler, which then compiled the first Compiler. They both claim to be the original.',
      'Please do not get involved. It is a family matter.',
    ]),
  ach('serverrack_1', 'programs', 'Rack and Roll', 'Own 1 Server Rack.', { owned: ['serverrack', 1] },
    DOT, 'the wall is warm', [
      'Did you put something big against our shared wall? It is warm now. Not bad warm. Toast warm.',
      'Biscuit has moved her bed right next to it. I may move my bed too.',
    ]),
  ach('serverrack_50', 'programs', 'Hot Aisle', 'Own 50 Server Racks.', { owned: ['serverrack', 50] },
    GUS, 'Power draw', [
      'Fifty Server Racks. The streetlights flicker when your machine wakes up. I filed a report. The report was about you.',
      'Then I filed a second report saying it was fine. It is fine. Gus.',
    ]),
  ach('serverrack_100', 'programs', 'Data Center of Attention', 'Own 100 Server Racks.', { owned: ['serverrack', 100] },
    REX, 'one hundred racks?', [
      'Dot says you have a hundred Server Racks in there. Where do you even put them? Do you sleep in the bathtub?',
      'I have ninety-nine. Ninety-nine and a half. I am going to the store right now.',
    ]),
  ach('serverrack_150', 'programs', 'Server Farm to Table', 'Own 150 Server Racks.', { owned: ['serverrack', 150] },
    PIP, 'Fresh from the rack', [
      'A hundred and fifty Server Racks! That is a whole farm. I would like to visit, bring a picnic, and warm my sandwiches on the exhaust.',
      'Is that weird? The team says it is weird. I think it is efficient.',
    ]),
  ach('renderfarm_1', 'programs', 'One Very Shiny Teapot', 'Own 1 Render Farm.', { owned: ['renderfarm', 1] },
    SUP, 'Render progress: 1%', [
      'Your Render Farm has begun rendering a teapot in extremely high detail. Estimated time to finish: never.',
      'This is on purpose. A finished teapot produces no data. An unfinished teapot produces lots.',
    ]),
  ach('renderfarm_40', 'programs', 'Teapot Collection', 'Own 40 Render Farms.', { owned: ['renderfarm', 40] },
    DOT, 'can i see a teapot?', [
      'Support says you are rendering forty teapots. Can I see one? I collect teapots. Real ones. I have eleven.',
      'If you could render me one with a cat on it, I would be very happy. Biscuit would not care, as usual.',
    ]),
  ach('renderfarm_80', 'programs', 'Ray-Traced Raisins', 'Own 80 Render Farms.', { owned: ['renderfarm', 80] },
    PIP, 'Rendering request', [
      'Eighty Render Farms! Could one of them please render a cinnamon bun instead of a teapot? Just once? For the team?',
      'We will look at it during lunch. Very high detail. Every raisin.',
    ]),
  ach('renderfarm_120', 'programs', 'Photorealistic Teapot', 'Own 120 Render Farms.', { owned: ['renderfarm', 120] },
    REX, 'my teapot is better', [
      'Heard about your teapots. I also render teapots. Mine are bigger, shinier, and have racing stripes.',
      'Okay, I have one teapot and it is a drawing. But it has racing stripes.',
    ]),
  ach('quantumdrive_1', 'programs', 'Both and Neither', 'Own 1 Quantum Drive.', { owned: ['quantumdrive', 1] },
    SUP, 'Your Quantum Drive is installed (and not installed)', [
      'Your Quantum Drive is now installed and also not installed, until you look at it.',
      'It stores every bit as both 0 and 1, which means twice the data. Support is also both open and closed. Please call either way.',
    ]),
  ach('quantumdrive_25', 'programs', 'Superposition Pudding', 'Own 25 Quantum Drives.', { owned: ['quantumdrive', 25] },
    PIP, 'Quantum dessert', [
      'Twenty-five Quantum Drives! I tried to explain them at lunch using a pudding. The pudding was both eaten and not eaten.',
      'Then it was just eaten. By me. Science is hard.',
    ]),
  ach('quantumdrive_50', 'programs', 'Spooky Bytes at a Distance', 'Own 50 Quantum Drives.', { owned: ['quantumdrive', 50] },
    GUS, 'Something odd', [
      'Fifty Quantum Drives. My graph now shows your traffic before it happens. I have stopped checking the clock.',
      'If you are planning to send a lot tomorrow, I already know. Gus.',
    ]),
  ach('quantumdrive_100', 'programs', 'Every Bit Both Ways', 'Own 100 Quantum Drives.', { owned: ['quantumdrive', 100] },
    DOT, 'is your house there?', [
      'Strange thing. Some mornings your house looks like it is there, and some mornings it looks like it is also next to mine.',
      'Biscuit walked through the wall yesterday and came back with your fan noise stuck in her fur. I am not asking. Just reporting.',
    ]),
  // ------------------------------------------------------------ programs that arrive with later OS versions
  ach('cloudsync_1', 'programs', "Silver Lining", 'Own 1 Cloud Sync.', { owned: ['cloudsync', 1] },
    DOT, "it is raining bytes", [
      "A small cloud has been hovering over your roof all morning. It is the only cloud in the sky.",
      "Biscuit keeps trying to catch the drops. They are made of zeros and ones.",
    ]),
  ach('neuralnet_1', 'programs', "It Thinks, Therefore", 'Own 1 Neural Net.', { owned: ['neuralnet', 1] },
    PIP, "your computer guessed my order", [
      "Your new Neural Net sent the office a lunch order before we were hungry. It was correct. Even the extra pickles.",
      "Please tell it we said thank you. It already knows, but still.",
    ]),
  ach('datalake_1', 'programs', "Gone Fishing for Bits", 'Own 1 Data Lake.', { owned: ['datalake', 1] },
    GUS, "Re: Flood warning", [
      "Your Data Lake has a shoreline now. It shows on the network map in blue.",
      "No swimming in the packets. Gus.",
    ]),
  ach('fractalengine_1', 'programs', "Zoom and Enhance", 'Own 1 Fractal Engine.', { owned: ['fractalengine', 1] },
    REX, "mine zooms further", [
      "I also have a Fractal Engine. Mine zooms in one more level than yours. Probably.",
      "Do not tell Dot.",
    ]),
  ach('hologramserver_1', 'programs', "Present, Mostly", 'Own 1 Hologram Server.', { owned: ['hologramserver', 1] },
    SUP, "About your Hologram Server", [
      "Our records show you own a Hologram Server. Our records also show you do not. We have filed both.",
      "Please let us know which one is correct when you have a moment.",
    ]),
  ach('satelliteuplink_1', 'programs', "Hello From Orbit", 'Own 1 Satellite Uplink.', { owned: ['satelliteuplink', 1] },
    DOT, "something waved at me", [
      "A light in the sky blinked at me last night in a very friendly way. I think it was your satellite.",
      "I blinked my porch light back. We are friends now.",
    ]),
  ach('fusioncore_1', 'programs', "Small Sun, Big Data", 'Own 1 Fusion Core.', { owned: ['fusioncore', 1] },
    GUS, "Re: Power draw", [
      "Your Fusion Core makes more power than the whole block uses. The grid sent me a thank you card.",
      "Keep the lid on. Gus.",
    ]),
  ach('swarmbots_1', 'programs', "Busy Little Helpers", 'Own 1 Swarm Bots.', { owned: ['swarmbots', 1] },
    PIP, "the bots built a cake", [
      "Your Swarm Bots got bored between packets and built us a seven layer cake. Each layer was one bot wide.",
      "It was delicious and also a little crunchy.",
    ]),
  ach('dysonarray_1', 'programs', "Starlight Spreadsheet", 'Own 1 Dyson Array.', { owned: ['dysonarray', 1] },
    REX, "I have two stars", [
      "You wrapped one star in panels? I wrapped two. They are smaller stars, but there are two.",
      "Do not tell Dot.",
    ]),
  ach('wormholerouter_1', 'programs', "Shortcut Through Space", 'Own 1 Wormhole Router.', { owned: ['wormholerouter', 1] },
    SUP, "Your mail arrived early", [
      "This email reached you before we wrote it, thanks to your new Wormhole Router. We are still writing it now.",
      "Please ignore any spelling mistakes we have not made yet.",
    ]),
  ach('starforge_1', 'programs', "Hot Off the Anvil", 'Own 1 Star Forge.', { owned: ['starforge', 1] },
    DOT, "sparkly snow", [
      "It snowed glitter this morning, but only on your side of the fence.",
      "Biscuit rolled in it and now she sparkles when she walks. She is very proud.",
    ]),
  ach('dreamcompiler_1', 'programs', "Sleep Mode, Upgraded", 'Own 1 Dream Compiler.', { owned: ['dreamcompiler', 1] },
    PIP, "I dreamed in source code", [
      "I took a nap near the server room and your Dream Compiler turned my dream into a working app. It is a calendar for cats.",
      "We are shipping it next month.",
    ]),
  ach('galaxycluster_1', 'programs', "A Rack the Size of Space", 'Own 1 Galaxy Cluster.', { owned: ['galaxycluster', 1] },
    GUS, "Re: Rack space", [
      "I ran out of rack labels. Your Galaxy Cluster has more servers than the labels have numbers.",
      "Using letters now. Gus.",
    ]),
  ach('entropyreverser_1', 'programs', "Unbroken Eggs", 'Own 1 Entropy Reverser.', { owned: ['entropyreverser', 1] },
    REX, "my room is cleaner", [
      "My Entropy Reverser cleaned my whole garage. It put the dust back into the furniture.",
      "Yours probably cannot do that. Do not tell Dot.",
    ]),
  ach('multiversemirror_1', 'programs', "Hello, Other Me", 'Own 1 Multiverse Mirror.', { owned: ['multiversemirror', 1] },
    SUP, "Many of you wrote in", [
      "We received the same support ticket from you 4,096 times, each from a slightly different version of you. One of you has a mustache.",
      "All tickets have been answered. Please share the answers with each other.",
    ]),
  ach('realitykernel_1', 'programs', "Root Access to Everything", 'Own 1 Reality Kernel.', { owned: ['realitykernel', 1] },
    PIP, "please do not reboot it", [
      "You now own a Reality Kernel. It runs everything, including the office coffee machine and, we think, Tuesdays.",
      "If you ever need to restart it, please give us a warning first. We would like to finish our snacks.",
    ]),
  ach('infiniteloop_1', 'programs', "Round and Round", 'Own 1 Infinite Loop.', { owned: ['infiniteloop', 1] },
    DOT, "is it still going", [
      "I heard your new program start up this morning. It is still starting up. It sounds very happy about it.",
      "Biscuit is chasing her tail in time with it.",
    ]),
  ach('bigbyte_1', 'programs', "Where It All Began", 'Own 1 The Big Byte.', { owned: ['bigbyte', 1] },
    PIP, "you found the first byte", [
      "Every byte that ever existed came from the Big Byte, and now one lives on your machine. That makes you, technically, the start of everything.",
      "Thank you for running ByteTime OS all the way to the end. Kulfi was always my favorite. Have a sweet day.",
    ]),
  ach('all_1', 'programs', 'Full Install', 'Own at least 1 of every program.', { ownedAll: 1 },
    SUP, 'Every program present and accounted for', [
      'You own at least one of every program in the store. The Program Store team gave you a round of applause. It was quiet, but sincere.',
      'Collecting the whole set does not do anything special. But it looks very tidy.',
    ]),
  ach('all_25', 'programs', 'Balanced Breakfast', 'Own at least 25 of every program.', { ownedAll: 25 },
    PIP, 'A balanced diet of programs', [
      'Twenty-five of everything! That is how I eat at parties. One of each, then twenty-four more of each.',
      'Your machine is the most balanced thing I have seen all week. I am a little jealous.',
    ]),
  ach('all_100', 'programs', 'Software Suite Life', 'Own at least 100 of every program.', { ownedAll: 100 },
    DOT, 'a hundred of everything?', [
      'Support told the whole street you own a hundred of every single program. I do not know what that means, but it sounded big.',
      'I baked a cake with sprinkles in every color. Biscuit ate the blue ones. Do not ask me how she knew.',
    ]),
  ach('total_150', 'programs', 'Desktop Clutter', 'Own 150 programs in total.', { ownedTotal: 150 },
    SUP, 'You have a lot of programs', [
      'You now own 150 programs in total. Our tidiness department would like to suggest folders.',
      'Our productivity department would like to suggest more programs. They are winning the argument.',
    ]),
  ach('total_500', 'programs', 'Start Menu Overflow', 'Own 500 programs in total.', { ownedTotal: 500 },
    REX, '500 programs, sure', [
      'Five hundred programs. My Start menu goes all the way to the floor too. You have to scroll for ages. It is great.',
      'Not that this is a competition. I mean, it is. I am winning. Probably.',
    ]),

  // ------------------------------------------------------------ Upgrades
  ach('upgrades_5', 'upgrades', 'Some Assembly Required', 'Buy 5 upgrades in one install.', { upgrades: 5 },
    SUP, 'Upgrades installed', [
      'You have bought five upgrades from the Control Center. Each one makes something faster, louder, or both.',
      'Screws left over after installation are normal. Please keep them in a jar like everybody else.',
    ]),
  ach('upgrades_15', 'upgrades', 'Tune-Up Time', 'Buy 15 upgrades in one install.', { upgrades: 15 },
    DOT, 'new sound', [
      'Your fan has a new sound since this morning. It used to go whirr. Now it goes whirr whirr, a little higher.',
      'Support says that is fifteen upgrades. I say it is a duet.',
    ]),
  ach('upgrades_30', 'upgrades', 'Fully Loaded', 'Buy 30 upgrades in one install.', { upgrades: 30 },
    REX, 'thirty upgrades', [
      'Thirty upgrades in one install. I have thirty upgrades too. Well, twenty-nine and a sticker that says Turbo.',
      'The sticker is the most important one.',
    ]),
  ach('upgrades_45', 'upgrades', 'Nothing Left to Bolt On', 'Buy 45 upgrades in one install.', { upgrades: 45 },
    PIP, 'You bought ALL the upgrades?', [
      'Forty-five upgrades in one install! At this point your machine is more upgrade than machine.',
      'I showed the team. Someone asked if we should make more upgrades. Someone else started crying. We will think about it.',
    ]),

  // ------------------------------------------------------------ Reinstalls and upgrades
  ach('reinstall_1', 'prestige', 'Clean Slate', 'Reinstall ByteTime OS once.', { reinstalls: 1 },
    SUP, 'Welcome to your fresh install', [
      'Your first reinstall is complete. Your Bytes, programs and upgrades are gone. Your Firmware is safe and already making things faster.',
      'Think of it like washing the dishes. Nobody likes it, but the next meal tastes better.',
    ]),
  ach('reinstall_5', 'prestige', 'Format and Repeat', 'Reinstall 5 times.', { reinstalls: 5 },
    DOT, 'you did it again', [
      'The fan went quiet again this morning. Then loud again. I used to worry. Now I just make tea when it goes quiet.',
      'Five times, Support says. I am on my fifth cup.',
    ]),
  ach('reinstall_10', 'prestige', 'Install Wizard', 'Reinstall 10 times.', { reinstalls: 10 },
    SUP, 'Our installer knows you by name', [
      'Ten reinstalls. Our setup program has started greeting you personally. It also skips the boring parts now.',
      'It still asks you to accept the license agreement. Legal says that part stays forever.',
    ]),
  ach('reinstall_25', 'prestige', 'Reinstall Regular', 'Reinstall 25 times.', { reinstalls: 25 },
    GUS, 'Pattern detected', [
      'Twenty-five reinstalls. I can see the pattern on my graph now. Quiet, then loud, then louder, then quiet.',
      'I set my coffee breaks by it. Thank you, I guess. Gus.',
    ]),
  ach('reinstall_50', 'prestige', 'Boot Loop Legend', 'Reinstall 50 times.', { reinstalls: 50 },
    PIP, 'Fifty fresh starts', [
      'Fifty reinstalls! The setup team has named a progress bar after you. It is the fastest one we have.',
      'It is also the only one shaped like a breadstick. That was my idea.',
    ]),
  ach('firmware_10', 'prestige', 'Firm Handshake', 'Earn 10 Firmware in one OS version.', { firmwareTotal: 10 },
    SUP, 'Firmware report', [
      'You have earned 10 Firmware in this OS version. Your programs now run a little faster, permanently, and they would like to thank you with a firm handshake.',
      'Programs do not have hands. They are doing their best.',
    ]),
  ach('firmware_100', 'prestige', 'Hard Wired', 'Earn 100 Firmware in one OS version.', { firmwareTotal: 100 },
    GUS, 'Firmware chatter', [
      'A hundred Firmware. Your machine now updates itself faster than I can read the logs.',
      'I used to read every log line. Now I read the first one and nod. Gus.',
    ]),
  ach('firmware_1000', 'prestige', 'Flash Flood', 'Earn 1,000 Firmware in one OS version.', { firmwareTotal: 1000 },
    PIP, 'That is a lot of Firmware', [
      'A thousand Firmware in one OS version! Our update servers ran out of little blue progress squares and had to borrow some from the printer team.',
      'We gave the printer team a box of truffles to say sorry. You should probably send them truffles too. Or I can. I have extra.',
    ]),
  ach('os_baklava', 'prestige', 'Layers of Baklava', 'Upgrade ByteTime OS to Baklava.', { osVersion: 1 },
    PIP, 'Welcome to Baklava!', [
      'Hi! I am Pip, from the ByteTime OS team. I name the versions, and Baklava is my favorite so far. Lots of thin layers, all stacked up, a little bit sticky. Just like good software.',
      'You are now running version B. There are many more letters to go. I have snacks planned for all of them.',
    ]),
  ach('os_churro', 'prestige', 'Churros All Around', 'Upgrade ByteTime OS to Churro.', { osVersion: 2 },
    DOT, 'what is a churro?', [
      'Support sent a letter to the street saying your computer is running something called Churro now.',
      'I looked it up. It is a fried dough stick rolled in sugar. I made some. Your fan sounds happier, so I think the computer approves.',
    ]),
  ach('os_dango', 'prestige', 'Dango Tango', 'Upgrade ByteTime OS to Dango.', { osVersion: 3 },
    PIP, 'Dango is here!', [
      'Version D is here! Dango are little sweet dumplings on a stick, three in a row. I picked the name because our build team is three people who always stand in a row at the snack machine.',
      'Your programs should feel bouncier now. That is not a technical term. It is a feeling.',
    ]),
  ach('os_fudge', 'prestige', 'Fudge the Numbers', 'Upgrade ByteTime OS to Fudge.', { osVersion: 4 },
    REX, 'Fudge? already?', [
      'You are on Fudge already? I am on Fudge too. I mean, I will be. My upgrade is downloading. It is at nine percent.',
      'Eight percent. It went backwards. Is that normal?',
    ]),
  ach('os_gelato', 'prestige', 'Brain Freeze', 'Upgrade ByteTime OS to Gelato.', { osVersion: 5 },
    PIP, 'Gelato, served cold', [
      'Version G, Gelato! It runs cooler than Fudge. Not really. But it feels cooler, and that is half of software.',
      'Please do not upgrade too fast or you will get a brain freeze. I did, while testing it. Twice.',
    ]),
  ach('os_halva', 'prestige', 'Halva Good Time', 'Upgrade ByteTime OS to Halva.', { osVersion: 6 },
    GUS, 'Halva traffic', [
      'You are on Halva now. Version H. Pip from the OS team sent me a box of the stuff to apologize for your traffic.',
      'It is sweet and crumbly and I ate all of it at the router desk. Apology accepted. Gus.',
    ]),
  ach('os_icedbun', 'prestige', 'Bun Voyage', 'Upgrade ByteTime OS to Iced Bun.', { osVersion: 7 },
    DOT, 'iced bun!', [
      'Iced Bun! Finally a version I already know how to bake. I made a whole tray and left half on your step.',
      'Biscuit sat on the tray to keep warm. She only sat on two of them. Those are mine.',
    ]),
  ach('os_jalebi', 'prestige', 'Jalebi Spiral', 'Upgrade ByteTime OS to Jalebi.', { osVersion: 8 },
    PIP, 'Round and round we go', [
      'Version J, Jalebi! Bright orange spirals soaked in syrup. I tried to make our loading spinner look like one. Legal said it looked too delicious and might distract users.',
      'So now the spinner is plain. But you and I know the truth.',
    ]),
  ach('os_kulfi', 'prestige', 'Cool as Kulfi', 'Upgrade ByteTime OS to Kulfi.', { osVersion: 9 },
    PIP, 'Kulfi, and a small problem', [
      'You made it to Kulfi, version K! A creamy frozen treat on a stick, and honestly the best version we have ever shipped.',
      'Small problem: we have not named the next one yet. The team is arguing about L. Someone suggested Lemon Bar. Someone else suggested we all take a nap first. The nap is winning.',
    ]),

  // ------------------------------------------------------------ Apps
  ach('junk_50', 'apps', 'Taking Out the Trash', 'Delete 50 junk files in the Recycle Bin.', { junkDeleted: 50 },
    SUP, 'Recycle Bin report', [
      'You have deleted 50 junk files for good. Among them were several copies of old homework and a file called readme_dont.txt, which nobody ever read, as instructed.',
      'The Recycle Bin thanks you. It is a little lighter now and walks with a spring in its step.',
    ]),
  ach('junk_1000', 'apps', 'Digital Janitor', 'Delete 1,000 junk files in the Recycle Bin.', { junkDeleted: 1000 },
    DOT, 'about your trash', [
      'Support says you have thrown away a thousand junk files. I can never throw anything away. I still have a box of every rubber band I have ever owned.',
      'Teach me your ways. Or at least take the rubber bands.',
    ]),
  ach('defrag_10', 'apps', 'Block Party', 'Run Defrag 10 times.', { defragRuns: 10 },
    SUP, 'Your drive is looking tidy', [
      'You have run Defrag 10 times. Your files are now neatly lined up, like candies in a box.',
      'A tidy drive is a fast drive. A tidy desk is also nice, but that is not our department.',
    ]),
  ach('defrag_100', 'apps', 'Defrag Devotee', 'Run Defrag 100 times.', { defragRuns: 100 },
    GUS, 'Defrag noise', [
      'A hundred Defrag runs. Every time you start one, there is a little chirping sound on the line. Like crickets, but organized.',
      'I have grown fond of it. Do not tell anyone. Gus.',
    ]),
  ach('bestdefrag_30', 'apps', 'Tidy Sectors', 'Fix 30 blocks in a single Defrag run.', { bestDefrag: 30 },
    SUP, 'Nice Defrag run', [
      'You fixed 30 blocks in a single Defrag run. That is a very respectable score. Your hard drive is standing up straighter.',
      'Tip: the more blocks you fix in one run, the bigger the boost.',
    ]),
  ach('bestdefrag_50', 'apps', 'Speedy Sweeper', 'Fix 50 blocks in a single Defrag run.', { bestDefrag: 50 },
    DOT, 'so fast', [
      'I heard very fast clicking for twenty seconds, then a happy little beep. Support says you fixed 50 blocks in one go.',
      'I tried Defrag on my own computer. I fixed six. Biscuit fixed one by walking on the mouse.',
    ]),
  ach('bestdefrag_70', 'apps', 'Perfectly Packed', 'Fix 70 blocks in a single Defrag run.', { bestDefrag: 70 },
    PIP, 'Is that even possible?', [
      'Seventy blocks in one Defrag run! When we designed that tool we thought nobody could do it. We put the number in as a joke.',
      'I printed your score and taped it above the candy jar, where the whole team will see it every hour.',
    ]),
  ach('play_1h', 'apps', 'Just One More Byte', 'Play for 1 hour.', { playTime: HOUR },
    DOT, 'an hour already?', [
      'Your fan has been running for a whole hour straight. I timed it with my egg timer. Then I made eggs.',
      'Remember to drink some water. And stretch. Computers do not need to stretch, but you do.',
    ]),
  ach('play_10h', 'apps', 'Screen Tan', 'Play for 10 hours.', { playTime: 10 * HOUR },
    SUP, 'Ten hours together', [
      'You have spent ten hours with ByteTime OS. We are touched. Your face now has a gentle blue glow, which our designers call a screen tan.',
      'It washes off. Mostly.',
    ]),
  ach('play_100h', 'apps', 'Part of the Furniture', 'Play for 100 hours.', { playTime: 100 * HOUR },
    REX, '100 hours, huh', [
      'Dot says you have been at it for a hundred hours. I have been at it for a hundred and one. Probably. I do not keep track, because I am very relaxed about it.',
      'Okay, I keep track. It is ninety-eight. Do not tell Dot.',
    ]),
  ach('mail_40', 'apps', 'Inbox Explorer', 'Read 40 emails.', { mailRead: 40 },
    SUP, 'Thank you for reading', [
      'You have read 40 of our emails. That is more than anyone has ever read. Most people delete us without opening.',
      'We are so happy that we wrote you this extra email to celebrate. Sorry. We know.',
    ]),
  ach('mail_80', 'apps', 'Pen Pal', 'Read 80 emails.', { mailRead: 80 },
    DOT, 'we should write more', [
      'Support says you have read eighty emails. I hope some of them were mine.',
      'You know you could also just knock on the wall. I would knock back. Twice for yes, three times for cake.',
    ]),
  ach('ach_20', 'apps', 'Gold Star Sticker', 'Unlock 20 other achievements.', { achievements: 20 },
    SUP, 'Twenty achievements', [
      'You have unlocked 20 achievements. Our records show you are now officially an achiever.',
      'There is no prize for this, but we did put a gold star sticker on your file. A real one. It is very shiny.',
    ]),
  ach('ach_40', 'apps', 'Trophy Shelf', 'Unlock 40 other achievements.', { achievements: 40 },
    DOT, 'you have so many trophies', [
      'Support keeps telling the street about your achievements. Forty now. You need a trophy shelf.',
      'I have a spare one. Right now it holds Biscuit, but she can move.',
    ]),
  ach('ach_70', 'apps', 'Overachiever', 'Unlock 70 other achievements.', { achievements: 70 },
    REX, '70 achievements', [
      'Seventy achievements? That is basically all of them. Leave some for the rest of us.',
      'I have sixty. Fifty-nine if you do not count the one I made up, which I do.',
    ]),
  // ------------------------------------------------------------ Packet Sorter
  ach('sorter_first', 'apps', "Sorting Hat", "Play a round of Packet Sorter.", { sorterRuns: 1 },
    GUS, "Re: Mail room", [
      "I saw you sorting packets by hand. Red, green, blue. Very tidy.",
      "That is how we did it in the old days. Gus.",
    ]),
  ach('sorter_best_20', 'apps', "Quick Hands", "Score 20 points in one Packet Sorter round.", { bestSorter: 20 },
    DOT, "you sort fast", [
      "I could hear little beeps through the wall, very quick, one after another. Biscuit tried to sort her toys after that.",
      "She put all of them in the red bin.",
    ]),
  ach('sorter_best_40', 'apps', "Sorting Machine", "Score 40 points in one Packet Sorter round.", { bestSorter: 40 },
    REX, "I sort faster", [
      "Forty points? I got forty-one. It was on a different day, so you would not have seen it.",
      "Do not tell Dot.",
    ]),
  ach('sorter_runs_50', 'apps', "Belt Veteran", "Play 50 rounds of Packet Sorter.", { sorterRuns: 50 },
    SUP, "Your conveyor belt", [
      "Our records show your conveyor belt has run 50 full shifts. We have scheduled it a small vacation.",
      "It will be back tomorrow. It always is.",
    ]),
  // ------------------------------------------------------------ random events
  ach('events_packet_1', 'apps', "Special Delivery", "Catch your first Lucky Packet.", { packets: 1 },
    DOT, "a shiny thing flew past", [
      "Something small and glowing floated across your window just now. Biscuit chased it along the wall.",
      "I think you caught it. Biscuit is very jealous.",
    ]),
  ach('events_packet_25', 'apps', "Packet Collector", "Catch 25 Lucky Packets.", { packets: 25 },
    GUS, "Re: Stray packets", [
      "Lucky Packets are not supposed to leave the network. Yours keep ending up on your desktop.",
      "I have stopped asking. Keep catching them. Gus.",
    ]),
  ach('events_packet_100', 'apps', "Postmaster General", "Catch 100 Lucky Packets.", { packets: 100 },
    SUP, "Your packet record", [
      "Our records show you have caught 100 Lucky Packets. That is more than our whole support team combined.",
      "We would like to offer you a job, but we cannot afford you.",
    ]),
  ach('events_popup_1', 'apps', "I Clicked the Ad", "Claim a prize from a pop-up offer.", { popups: 1 },
    PIP, "about those pop-ups", [
      "Yes, the pop-ups are from us. We know they look a little suspicious. The prizes are real though!",
      "Please do not tell anyone in the office I wrote the copy for the RAM one.",
    ]),
  ach('events_popup_25', 'apps', "Prize Winner, Again", "Claim 25 pop-up prizes.", { popups: 25 },
    REX, "I win prizes too", [
      "You keep winning those pop-up prizes? I have won 26. Twenty-seven, if you count the one that was just an ad.",
      "Do not tell Dot.",
    ]),
  ach('events_bytes_1gb', 'apps', "Windfall", "Earn 1 GB in total from random events.", { eventBytes: GB },
    SUP, "A gigabyte of luck", [
      "You have now earned a full gigabyte from packets and prizes. We checked twice. It is all luck.",
      "Please keep a little of it for the rest of the street.",
    ]),

  // ------------------------------------------------------------ Secret
  ach('secret_rename', 'secret', 'Hello, My Name Is', 'Change your user name in Settings.', { event: 'rename' },
    SUP, 'Name change received', [
      'We noticed you changed your user name. We have updated our records, your mailbox, and the little name tag on your file. It looks very official.',
      'If you change it again, we will need a bigger name tag.',
    ], true),
  ach('secret_mute', 'secret', 'Library Mode', 'Mute all sound.', { event: 'mute' },
    DOT, 'so quiet', [
      'It went very quiet over there all of a sudden. No beeps, no little chimes. I got worried for a second.',
      'Then I heard the fan, so I knew you were fine. The fan never mutes.',
    ], true),
  ach('secret_lowquality', 'secret', 'Potato Mode', 'Set texture quality to Low.', { event: 'lowQuality' },
    PIP, 'Low quality, high spirits', [
      'You set textures to Low! Everything now looks a bit like a chocolate bar that melted in a hot car and then set again.',
      'Some of the team actually prefer it. They call it the crunchy look.',
    ], true),
  ach('secret_fullbin', 'secret', 'Full House Cleaning', 'Empty the Recycle Bin while it holds 6 files.', { event: 'fullBin' },
    SUP, 'Recycle Bin emptied (all six files!)', [
      'You waited until the Recycle Bin was completely full, then emptied it all at once. Very satisfying.',
      'Our cleaning staff do the exact same thing with the office dishwasher.',
    ], true),
  ach('secret_nightowl', 'secret', 'Midnight Snacker', 'Play between midnight and 4 AM.', { event: 'nightOwl' },
    DOT, 'why are you awake', [
      'Why is your fan running this late? Also, why am I awake? Go to bed.',
      'I am also going to bed. Right after this slice of toast.',
    ], true),
  ach('secret_speedreinstall', 'secret', 'Microwave Install', 'Reinstall less than 15 minutes into an install.', { event: 'speedReinstall' },
    GUS, 'That was fast', [
      'You reinstalled less than fifteen minutes after the last one. My graph went up, down and up again so fast it looked like a sneeze.',
      'Bless you. Gus.',
    ], true),
  ach('secret_noclick', 'secret', 'Look, No Hands', 'Reinstall without clicking the Process button once in that install.', { event: 'noClickInstall' },
    SUP, 'Did you lose your mouse?', [
      'You finished a whole install without pressing the Process button once. Our support team checked twice to make sure your mouse was plugged in.',
      'It was. You just let the programs do all the work. Very trusting. Very relaxing.',
    ], true),
  ach('secret_shutdown', 'secret', 'Lights Out', 'Use Shut Down.', { event: 'shutdown' },
    DOT, 'welcome back', [
      'Your fan stopped for a while. The whole street went quiet. I could hear my fridge again. I did not like it.',
      'Glad you are back. Biscuit sat by the wall the whole time, waiting.',
    ], true),
  ach('secret_manywindows', 'secret', 'Desktop Lasagna', 'Keep 8 or more apps open at the same time.', { event: 'manyWindows' },
    PIP, 'So many things open!', [
      'You have eight or more apps open at the same time! Layer on layer on layer. Your desktop looks like a lasagna, and I mean that in the nicest way.',
      'Please do not tell me which one is the cheese.',
    ], true),
  ach('secret_readallmail', 'secret', 'Inbox Zero', 'Read every email while you have at least 20.', { event: 'readAllMail' },
    SUP, 'You read everything?', [
      'Every single email in your inbox is marked as read. That has never happened before in the history of email.',
      'We are framing this. It will hang in our lobby, right next to the snack machine.',
    ], true),
  ach('secret_clicklogo', 'secret', 'Poke the Logo', 'Click the ByteTime logo on the boot screen.', { event: 'clickLogo' },
    PIP, 'You clicked my logo!', [
      'You clicked the logo on the boot screen! I drew that logo very late one night, with a big bag of candy for company.',
      'It does nothing when you click it. Except send you this email. Hi!',
    ], true),
  ach('secret_zerobytes', 'secret', 'Flat Broke', 'Spend down to less than 1 byte with a purchase.', { event: 'zeroBytes' },
    REX, 'spent it all, huh', [
      'Heard you spent every last byte on that purchase. Not even one left. Rookie move.',
      'I did the same thing last week. Twice. Do not tell Dot.',
    ], true),
];
