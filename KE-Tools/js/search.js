/* ============================================
   KE Tools — search.js
   Tool registry + global search (Ctrl+K)
   ============================================ */
window.KE = window.KE || {};

KE.Registry = [
  // ---------- Student ----------
  { id:"sgpa", name:"SGPA Calculator", cat:"student", catLabel:"Student", icon:"book", kw:"sgpa grade points semester credits" },
  { id:"cgpa", name:"CGPA Calculator", cat:"student", catLabel:"Student", icon:"book", kw:"cgpa semester weighted average" },
  { id:"attendance", name:"Attendance Calculator", cat:"student", catLabel:"Student", icon:"calendar", kw:"attendance percentage classes" },
  { id:"percentage", name:"Percentage Calculator", cat:"student", catLabel:"Student", icon:"calculator", kw:"percentage marks obtained total" },
  { id:"marks", name:"Marks Calculator", cat:"student", catLabel:"Student", icon:"note", kw:"marks internal external total pass fail" },
  { id:"target-sgpa", name:"Target SGPA Calculator", cat:"student", catLabel:"Student", icon:"target", kw:"target sgpa cgpa required" },
  { id:"attendance-planner", name:"Attendance Planner", cat:"student", catLabel:"Student", icon:"calendar", kw:"attendance planner miss classes required" },
  { id:"resume-builder", name:"Resume Builder", cat:"student", catLabel:"Student", icon:"note", kw:"resume cv curriculum vitae job profile education experience projects" },

  // ---------- Developer ----------
  { id:"json", name:"JSON Formatter", cat:"developer", catLabel:"Developer", icon:"{ }", kw:"json format minify validate" },
  { id:"base64", name:"Base64 Encoder / Decoder", cat:"developer", catLabel:"Developer", icon:"⎋", kw:"base64 encode decode text" },
  { id:"jwt", name:"JWT Decoder", cat:"developer", catLabel:"Developer", icon:"key", kw:"jwt token decode header payload" },
  { id:"regex", name:"Regex Tester", cat:"developer", catLabel:"Developer", icon:"/.*/", kw:"regex regular expression tester match" },
  { id:"uuid", name:"UUID Generator", cat:"developer", catLabel:"Developer", icon:"id", kw:"uuid guid generator v4" },
  { id:"hash", name:"Hash Generator", cat:"developer", catLabel:"Developer", icon:"#", kw:"hash sha256 sha384 sha512" },
  { id:"url", name:"URL Encoder / Decoder", cat:"developer", catLabel:"Developer", icon:"link", kw:"url encode decode uri" },
  { id:"timestamp", name:"Timestamp Converter", cat:"developer", catLabel:"Developer", icon:"clock", kw:"timestamp unix date time epoch" },
  { id:"html-entities", name:"HTML Entity Encoder / Decoder", cat:"developer", catLabel:"Developer", icon:"&amp;", kw:"html entity encode decode escape" },
  { id:"color", name:"Color Converter", cat:"developer", catLabel:"Developer", icon:"palette", kw:"color hex rgb hsl converter" },
  { id:"json-csv", name:"JSON ↔ CSV", cat:"developer", catLabel:"Developer", icon:"⇄", kw:"json csv convert" },

  // ---------- Image ----------
  { id:"compressor", name:"Image Compressor", cat:"image", catLabel:"Image", icon:"compressor", kw:"image compress quality size" },
  { id:"converter", name:"Image Converter", cat:"image", catLabel:"Image", icon:"rotate", kw:"image convert jpg png webp" },
  { id:"resizer", name:"Image Resizer", cat:"image", catLabel:"Image", icon:"crop", kw:"image resize width height" },
  { id:"cropper", name:"Image Cropper", cat:"image", catLabel:"Image", icon:"scissors", kw:"image crop aspect ratio" },
  { id:"rotate", name:"Image Rotate / Flip", cat:"image", catLabel:"Image", icon:"rotate", kw:"image rotate flip mirror" },
  { id:"base64-image", name:"Image → Base64", cat:"image", catLabel:"Image", icon:"image", kw:"image base64 data url" },

  // ---------- PDF ----------
  { id:"pdf-studio", name:"PDF Studio", cat:"pdf", catLabel:"PDF", icon:"edit", kw:"pdf workspace organize workflows tools hub" },
  { id:"pdf-insights", name:"PDF Text Insights", cat:"pdf", catLabel:"PDF", icon:"note", kw:"pdf local extractive summary key points action items search passages page references" },
  { id:"merge", name:"Merge PDF", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf merge combine join" },
  { id:"split", name:"Split PDF", cat:"pdf", catLabel:"PDF", icon:"scissors", kw:"pdf split pages range" },
  { id:"extract", name:"Extract Pages", cat:"pdf", catLabel:"PDF", icon:"upload", kw:"pdf extract pages" },
  { id:"delete-pages", name:"Delete Pages", cat:"pdf", catLabel:"PDF", icon:"trash", kw:"pdf delete remove pages" },
  { id:"reorder", name:"Reorder Pages", cat:"pdf", catLabel:"PDF", icon:"shuffle", kw:"pdf reorder pages drag" },
  { id:"rotate-pdf", name:"Rotate Pages", cat:"pdf", catLabel:"PDF", icon:"rotate", kw:"pdf rotate pages" },
  { id:"images-to-pdf", name:"Images → PDF", cat:"pdf", catLabel:"PDF", icon:"printer", kw:"images to pdf convert" },
  { id:"pdf-to-images", name:"PDF → Images", cat:"pdf", catLabel:"PDF", icon:"image", kw:"pdf to images render pages" },
  { id:"pdf-editor", name:"PDF Editor", cat:"pdf", catLabel:"PDF", icon:"edit", kw:"pdf editor text highlight draw signature image reorder delete pages" },
  { id:"write-document", name:"Write Document", cat:"pdf", catLabel:"PDF", icon:"note", kw:"write document word editor export pdf" },
  { id:"pdf-compress", name:"PDF Compressor", cat:"pdf", catLabel:"PDF", icon:"compressor", kw:"pdf compress reduce file size optimize" },
  { id:"scan-to-pdf", name:"Scan to PDF", cat:"pdf", catLabel:"PDF", icon:"scanner", kw:"scan paper camera photos images pdf" },
  { id:"pdf-ocr", name:"PDF OCR", cat:"pdf", catLabel:"PDF", icon:"note", kw:"pdf ocr scan recognize extract text image" },
  { id:"pdf-password-protect", name:"Password Protect PDF", cat:"pdf", catLabel:"PDF", icon:"lock", kw:"pdf password protect encrypt secure lock" },

  // ---------- Utilities ----------
  { id:"qr", name:"QR Generator", cat:"utilities", catLabel:"Utilities", icon:"▦", kw:"qr code generator wifi vcard" },
  { id:"barcode", name:"Barcode Generator", cat:"utilities", catLabel:"Utilities", icon:"|||", kw:"barcode generator code128" },
  { id:"password", name:"Password Generator", cat:"utilities", catLabel:"Utilities", icon:"lock", kw:"password generator strength secure" },
  { id:"stopwatch", name:"Stopwatch", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"stopwatch lap timer" },
  { id:"timer", name:"Timer", cat:"time", catLabel:"Time & Date", icon:"timer", kw:"timer countdown" },
  { id:"pomodoro", name:"Pomodoro", cat:"productivity", catLabel:"Productivity", icon:"tomato", kw:"pomodoro focus break work" },
  { id:"units", name:"Unit Converter", cat:"utilities", catLabel:"Utilities", icon:"⇌", kw:"unit converter length weight temperature" },
  { id:"age", name:"Age Calculator", cat:"time", catLabel:"Time & Date", icon:"cake", kw:"age calculator birth date" },
  { id:"date", name:"Date Calculator", cat:"time", catLabel:"Time & Date", icon:"📆", kw:"date calculator difference add subtract" },
  { id:"time-difference", name:"Time Difference", cat:"time", catLabel:"Time & Date", icon:"hourglass", kw:"time difference between" },
  { id:"timezone", name:"Time Zone Converter", cat:"time", catLabel:"Time & Date", icon:"globe", kw:"timezone time zone world cities convert" },
  { id:"digital-clock", name:"Digital Clock", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"digital clock live time" },
  { id:"analog-clock", name:"Analog Clock", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"analog clock live time" },
  { id:"scientific-calculator", name:"Scientific Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"scientific calculator sin cos tan sqrt logarithm" },
  { id:"bmi", name:"BMI Calculator", cat:"calculators", catLabel:"Calculators", icon:"activity", kw:"bmi body mass index weight height" },
  { id:"discount", name:"Discount Calculator", cat:"calculators", catLabel:"Calculators", icon:"percent", kw:"discount sale price percentage" },
  { id:"fuel-price", name:"Fuel Price Calculator", cat:"calculators", catLabel:"Calculators", icon:"fuel", kw:"fuel petrol diesel cost price litre" },
  { id:"mileage", name:"Mileage Calculator", cat:"calculators", catLabel:"Calculators", icon:"car", kw:"mileage km per litre fuel cost" },
  { id:"interest", name:"Interest Calculator", cat:"calculators", catLabel:"Calculators", icon:"percent", kw:"simple compound interest principal rate" },
  { id:"electricity", name:"Electricity Calculator", cat:"calculators", catLabel:"Calculators", icon:"bolt", kw:"electricity bill power watt kwh tariff" },
  { id:"currency", name:"Currency Calculator", cat:"calculators", catLabel:"Calculators", icon:"currency", kw:"currency exchange convert money" },
  { id:"emi", name:"EMI Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"emi loan monthly payment interest" },
  { id:"text-binary", name:"Text ↔ Binary", cat:"text", catLabel:"Text & Language", icon:"code", kw:"text binary encoder decoder ascii utf8" },
  { id:"morse", name:"Morse Code", cat:"text", catLabel:"Text & Language", icon:"signal", kw:"morse code encoder decoder dots dashes" },
  { id:"text-encryption", name:"Text Encryption", cat:"text", catLabel:"Text & Language", icon:"lock", kw:"encrypt decrypt aes password secure text" },
  { id:"text-counter", name:"Text & Spelling Counter", cat:"text", catLabel:"Text & Language", icon:"note", kw:"text counter word counter character sentence line" },
  { id:"tts", name:"Text to Speech", cat:"text", catLabel:"Text & Language", icon:"volume", kw:"text to speech tts voice male female child" },
  { id:"quotes", name:"Random Quotes", cat:"productivity", catLabel:"Productivity", icon:"quote", kw:"quotes sad happy crazy love nature motivation wisdom" },
  { id:"typing-test", name:"Typing Test", cat:"productivity", catLabel:"Productivity", icon:"keyboard", kw:"typing speed wpm accuracy test" },
  { id:"invoice", name:"Invoice Generator", cat:"productivity", catLabel:"Productivity", icon:"invoice", kw:"invoice generator bill tax items print" },
  { id:"dice", name:"Dice Roller", cat:"games", catLabel:"Games", icon:"dice", kw:"dice roller random d6 d20" },
  { id:"tic-tac-toe", name:"Tic Tac Toe", cat:"games", catLabel:"Games", icon:"game", kw:"tic tac toe noughts crosses game" },
  { id:"chess", name:"Chess", cat:"games", catLabel:"Games", icon:"game", kw:"chess board two player bot computer strategy" },
  { id:"coin-toss", name:"Coin Toss", cat:"games", catLabel:"Games", icon:"coin", kw:"coin flip heads tails random" },

  // ---------- New tools ----------
  { id:"text-case-converter", name:"Text Case Converter", cat:"developer", catLabel:"Developer", icon:"code", kw:"uppercase lowercase title case text transform" },
  { id:"slug-generator", name:"Slug Generator", cat:"developer", catLabel:"Developer", icon:"link", kw:"url slugify seo kebab case" },
  { id:"json-typescript", name:"JSON to TypeScript", cat:"developer", catLabel:"Developer", icon:"code", kw:"json typescript interface type generator" },
  { id:"yaml-json", name:"YAML to JSON", cat:"developer", catLabel:"Developer", icon:"code", kw:"yaml json convert" },
  { id:"xml-formatter", name:"XML Formatter", cat:"developer", catLabel:"Developer", icon:"code", kw:"xml format beautify pretty print" },
  { id:"css-minifier", name:"CSS Minifier", cat:"developer", catLabel:"Developer", icon:"code", kw:"css minify compress" },
  { id:"unicode-inspector", name:"Unicode Inspector", cat:"developer", catLabel:"Developer", icon:"code", kw:"unicode character code point inspect" },
  { id:"sql-formatter", name:"SQL Formatter", cat:"developer", catLabel:"Developer", icon:"code", kw:"sql format query pretty print" },
  { id:"html-preview", name:"HTML Preview", cat:"developer", catLabel:"Developer", icon:"code", kw:"html preview sandbox render" },
  { id:"text-diff", name:"Text Diff Checker", cat:"developer", catLabel:"Developer", icon:"code", kw:"compare text difference diff" },
  { id:"uuid-validator", name:"UUID Validator", cat:"developer", catLabel:"Developer", icon:"id", kw:"validate uuid guid" },
  { id:"json-escape", name:"JSON String Escape", cat:"developer", catLabel:"Developer", icon:"code", kw:"json escape unescape string" },
  { id:"json-schema", name:"JSON Schema Generator", cat:"developer", catLabel:"Developer", icon:"code", kw:"json schema infer generate" },
  { id:"lorem-generator", name:"Lorem Ipsum Generator", cat:"text", catLabel:"Text & Language", icon:"note", kw:"lorem ipsum placeholder text paragraphs" },
  { id:"text-reverser", name:"Text Reverser", cat:"text", catLabel:"Text & Language", icon:"note", kw:"reverse text characters words" },
  { id:"palindrome-checker", name:"Palindrome Checker", cat:"text", catLabel:"Text & Language", icon:"note", kw:"palindrome word phrase check" },
  { id:"duplicate-line-remover", name:"Duplicate Line Remover", cat:"text", catLabel:"Text & Language", icon:"note", kw:"remove duplicate lines clean text" },
  { id:"line-sorter", name:"Line Sorter", cat:"text", catLabel:"Text & Language", icon:"note", kw:"sort lines alphabetically text" },
  { id:"reading-time", name:"Reading Time Calculator", cat:"text", catLabel:"Text & Language", icon:"clock", kw:"reading time words minutes" },
  { id:"character-frequency", name:"Character Frequency", cat:"text", catLabel:"Text & Language", icon:"note", kw:"character count frequency text" },
  { id:"word-frequency", name:"Word Frequency", cat:"text", catLabel:"Text & Language", icon:"note", kw:"word count frequency analyze text" },
  { id:"study-planner", name:"Study Session Planner", cat:"student", catLabel:"Student", icon:"book", kw:"study planner schedule subjects sessions" },
  { id:"exam-countdown", name:"Exam Countdown", cat:"student", catLabel:"Student", icon:"calendar", kw:"exam countdown days remaining" },
  { id:"flashcards", name:"Flashcard Maker", cat:"student", catLabel:"Student", icon:"book", kw:"flashcards study learn question answer" },
  { id:"grade-planner", name:"Target Grade Planner", cat:"student", catLabel:"Student", icon:"target", kw:"grade target marks needed score" },
  { id:"study-break-planner", name:"Study Break Planner", cat:"student", catLabel:"Student", icon:"clock", kw:"study break focus schedule" },
  // ---------- Audio ----------
  { id:"audio-trim", name:"Audio Trimmer", cat:"audio", catLabel:"Audio", icon:"scissors", kw:"audio trim cut crop clip start end" },
  { id:"audio-merge", name:"Audio Merger", cat:"audio", catLabel:"Audio", icon:"paperclip", kw:"audio merge combine join files" },
  { id:"audio-split", name:"Audio Splitter", cat:"audio", catLabel:"Audio", icon:"scissors", kw:"audio split divide parts time" },
  { id:"audio-reverse", name:"Reverse Audio", cat:"audio", catLabel:"Audio", icon:"shuffle", kw:"audio reverse backward" },
  { id:"ringtone-maker", name:"Ringtone Maker", cat:"audio", catLabel:"Audio", icon:"volume", kw:"ringtone maker trim mobile phone" },
  { id:"audio-volume", name:"Audio Volume Changer", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio volume boost lower gain" },
  { id:"audio-fade", name:"Audio Fade In / Out", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio fade in fade out" },
  { id:"audio-speed", name:"Audio Speed Changer", cat:"audio", catLabel:"Audio", icon:"clock", kw:"audio speed faster slower playback rate" },
  { id:"audio-pitch", name:"Audio Pitch Changer", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio pitch raise lower semitone" },
  { id:"audio-noise-removal", name:"Audio Noise Removal", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio noise reduction background gate" },
  { id:"audio-silence-removal", name:"Remove Audio Silence", cat:"audio", catLabel:"Audio", icon:"scissors", kw:"audio silence remover pause quiet" },
  { id:"audio-converter", name:"Audio Converter", cat:"audio", catLabel:"Audio", icon:"rotate", kw:"audio convert wav opus format sample rate" },
  { id:"audio-compressor", name:"Audio Compressor", cat:"audio", catLabel:"Audio", icon:"compressor", kw:"audio compress reduce file size opus bitrate" },
  { id:"voice-recorder", name:"Voice Recorder", cat:"audio", catLabel:"Audio", icon:"volume", kw:"voice audio microphone recorder record" },
  { id:"speech-to-text", name:"Speech to Text", cat:"audio", catLabel:"Audio", icon:"note", kw:"speech to text transcribe dictation voice" },
  { id:"vocal-separator", name:"Vocal Separator", cat:"audio", catLabel:"Audio", icon:"volume", kw:"vocal separator isolate vocals instrumental karaoke center side" },
  // ---------- Video ----------
  { id:"video-trim", name:"Video Trimmer", cat:"video", catLabel:"Video", icon:"scissors", kw:"video trim cut clip start end" },
  { id:"video-merge", name:"Video Merger", cat:"video", catLabel:"Video", icon:"paperclip", kw:"video merge combine join clips" },
  { id:"video-crop", name:"Video Cropper", cat:"video", catLabel:"Video", icon:"crop", kw:"video crop frame aspect area" },
  { id:"video-rotate", name:"Video Rotator", cat:"video", catLabel:"Video", icon:"rotate", kw:"video rotate turn orientation" },
  { id:"video-speed", name:"Video Speed Changer", cat:"video", catLabel:"Video", icon:"clock", kw:"video speed fast slow playback" },
  { id:"video-subtitles", name:"Add Subtitles", cat:"video", catLabel:"Video", icon:"note", kw:"video subtitles srt captions burn in" },
  { id:"video-music", name:"Add Music to Video", cat:"video", catLabel:"Video", icon:"volume", kw:"video add music audio soundtrack" },
  { id:"video-text", name:"Add Text to Video", cat:"video", catLabel:"Video", icon:"note", kw:"video text title overlay caption" },
  { id:"video-logo", name:"Add Logo to Video", cat:"video", catLabel:"Video", icon:"image", kw:"video logo image watermark overlay" },
  { id:"video-compressor", name:"Video Compressor", cat:"video", catLabel:"Video", icon:"compressor", kw:"video compress reduce file size bitrate" },
  { id:"video-converter", name:"Video Converter", cat:"video", catLabel:"Video", icon:"rotate", kw:"video convert webm mp4 format" },
  { id:"video-to-gif", name:"Video to GIF", cat:"video", catLabel:"Video", icon:"image", kw:"video gif animated convert" },
  { id:"video-shorts-resize", name:"Reels / Shorts Resizer", cat:"video", catLabel:"Video", icon:"crop", kw:"video resize vertical 9:16 reels shorts tiktok" },
  { id:"screen-recorder", name:"Screen Recorder", cat:"video", catLabel:"Video", icon:"monitor", kw:"screen recorder capture desktop window" },
  { id:"video-extract-audio", name:"Extract Audio from Video", cat:"video", catLabel:"Video", icon:"volume", kw:"extract audio from video mp3 sound" },
  { id:"video-mute", name:"Mute Video", cat:"video", catLabel:"Video", icon:"volume", kw:"video mute remove audio sound" },
  { id:"video-frame-grabber", name:"Video Frame Grabber", cat:"video", catLabel:"Video", icon:"image", kw:"video frame grabber screenshot capture still" },
  { id:"tip-calculator", name:"Tip Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"tip gratuity bill split" },
  { id:"sales-tax", name:"Sales Tax Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"sales tax VAT price" },
  { id:"percentage-change", name:"Percentage Change Calculator", cat:"calculators", catLabel:"Calculators", icon:"percent", kw:"percentage increase decrease change" },
  { id:"split-bill", name:"Split Bill Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"split bill people share" },
  { id:"average-calculator", name:"Average Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"mean average numbers" },
  { id:"ratio-calculator", name:"Ratio Simplifier", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"ratio simplify proportion" },
  { id:"savings-goal", name:"Savings Goal Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"savings goal monthly deposit" },
  { id:"pace-calculator", name:"Running Pace Calculator", cat:"calculators", catLabel:"Calculators", icon:"activity", kw:"running pace speed distance time" },
  { id:"image-info", name:"Image Information", cat:"image", catLabel:"Image", icon:"image", kw:"image dimensions size metadata" },
  { id:"image-palette", name:"Image Color Palette", cat:"image", catLabel:"Image", icon:"palette", kw:"image extract colors palette" },
  { id:"grayscale-image", name:"Grayscale Image Maker", cat:"image", catLabel:"Image", icon:"image", kw:"grayscale black white image convert" },
  { id:"favicon-maker", name:"Favicon Maker", cat:"image", catLabel:"Image", icon:"image", kw:"favicon icon generate png" },
  { id:"pdf-info", name:"PDF Information", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf metadata page count inspect" },
  { id:"pdf-metadata", name:"PDF Metadata Editor", cat:"pdf", catLabel:"PDF", icon:"edit", kw:"pdf edit metadata title author subject keywords creator properties" },
  { id:"pdf-watermark", name:"PDF Watermark", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf watermark stamp text opacity color rotate angle page range" },
  { id:"pdf-page-numbers", name:"PDF Page Numbering", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf page numbers numbering custom range format position area click page preview footer header color start roman numeral skip cover prefix suffix font" },
  { id:"pdf-reverse-pages", name:"Reverse PDF Pages", cat:"pdf", catLabel:"PDF", icon:"shuffle", kw:"pdf reverse reorder pages" },
  { id:"quick-notes", name:"Quick Notes", cat:"productivity", catLabel:"Productivity", icon:"note", kw:"notes scratchpad save locally" },
  { id:"checklist", name:"Checklist", cat:"productivity", catLabel:"Productivity", icon:"note", kw:"checklist tasks to do list" },
  { id:"random-picker", name:"Random Name Picker", cat:"productivity", catLabel:"Productivity", icon:"shuffle", kw:"random picker choose winner list" },
  { id:"habit-tracker", name:"Daily Habit Tracker", cat:"productivity", catLabel:"Productivity", icon:"calendar", kw:"habit tracker daily streak" },
  { id:"date-countdown", name:"Date Countdown", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"countdown date days until event" },
  { id:"business-days", name:"Business Days Calculator", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"business weekdays working days" },
  { id:"time-arithmetic", name:"Time Add / Subtract", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"add subtract time duration" },
  { id:"work-hours", name:"Work Hours Calculator", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"work hours shift break time" },
  { id:"random-number", name:"Random Number Generator", cat:"utilities", catLabel:"Utilities", icon:"shuffle", kw:"random number integer range" },
  { id:"base-converter", name:"Number Base Converter", cat:"utilities", catLabel:"Utilities", icon:"code", kw:"binary decimal hexadecimal octal base convert" },
  { id:"color-contrast", name:"Color Contrast Checker", cat:"utilities", catLabel:"Utilities", icon:"palette", kw:"color contrast accessibility WCAG" },
  { id:"password-checker", name:"Password Strength Checker", cat:"utilities", catLabel:"Utilities", icon:"lock", kw:"password strength entropy checker" },
  { id:"file-size-converter", name:"File Size Converter", cat:"utilities", catLabel:"Utilities", icon:"calculator", kw:"bytes KB MB GB convert" },
  { id:"cooking-converter", name:"Cooking Unit Converter", cat:"utilities", catLabel:"Utilities", icon:"calculator", kw:"cooking cups tablespoons teaspoons ml" },
  { id:"network-status", name:"Network Status", cat:"utilities", catLabel:"Utilities", icon:"globe", kw:"internet online connection status" },
  { id:"rock-paper-scissors", name:"Rock Paper Scissors", cat:"games", catLabel:"Games", icon:"game", kw:"rock paper scissors game" },
  { id:"memory-match", name:"Memory Match", cat:"games", catLabel:"Games", icon:"game", kw:"memory matching cards game" },
  { id:"playing-card", name:"Playing Card Draw", cat:"games", catLabel:"Games", icon:"game", kw:"playing card random draw deck" },
  { id:"reaction-test", name:"Reaction Time Test", cat:"games", catLabel:"Games", icon:"activity", kw:"reaction test reflex speed" },
  { id:"higher-lower", name:"Higher or Lower", cat:"games", catLabel:"Games", icon:"game", kw:"higher lower guessing game number" },
  { id:"game-2048", name:"2048", cat:"games", catLabel:"Games", icon:"game", kw:"2048 puzzle merge numbers swipe" },
  { id:"snake-game", name:"Snake", cat:"games", catLabel:"Games", icon:"game", kw:"snake arcade game grid" },
  { id:"minesweeper", name:"Minesweeper", cat:"games", catLabel:"Games", icon:"game", kw:"minesweeper puzzle mines flags" },
  { id:"word-guess", name:"Word Guess", cat:"games", catLabel:"Games", icon:"game", kw:"word guess wordle 5 letter puzzle" },
  { id:"simon-says", name:"Simon Says", cat:"games", catLabel:"Games", icon:"game", kw:"simon says memory sequence colors" },

  // ---------- Phase 1: Student ----------
  { id:"citation-generator", name:"Bibliography & Citation Generator", cat:"student", catLabel:"Student", icon:"note", kw:"citation bibliography apa mla chicago source" },
  { id:"gpa-requirement", name:"GPA Requirement Calculator", cat:"student", catLabel:"Student", icon:"calculator", kw:"gpa target required remaining credits" },
  { id:"assignment-time-estimator", name:"Assignment Time Estimator", cat:"student", catLabel:"Student", icon:"clock", kw:"assignment work estimate pages hours timeline" },
  { id:"semester-grade-simulator", name:"Semester Grade Simulator", cat:"student", catLabel:"Student", icon:"calculator", kw:"semester grade weighted assessment simulator" },
  { id:"reading-comprehension-timer", name:"Reading Comprehension Timer", cat:"student", catLabel:"Student", icon:"timer", kw:"reading comprehension test timing wpm questions" },
  { id:"formula-sheet", name:"Formula & Equation Sheet", cat:"student", catLabel:"Student", icon:"book", kw:"formula equations math physics chemistry statistics" },
  { id:"assignment-deadline-tracker", name:"Assignment Deadline Tracker", cat:"student", catLabel:"Student", icon:"calendar", kw:"assignment deadline due date tracker" },
  { id:"lab-report-builder", name:"Lab Report Outline Builder", cat:"student", catLabel:"Student", icon:"note", kw:"lab report experiment purpose method results conclusion" },
  { id:"plagiarism-risk-checklist", name:"Plagiarism Risk Checklist", cat:"student", catLabel:"Student", icon:"checklist", kw:"plagiarism academic integrity citation checklist" },
  { id:"scholarship-eligibility", name:"Scholarship Eligibility Calculator", cat:"student", catLabel:"Student", icon:"target", kw:"scholarship eligibility gpa income service profile" },

  // ---------- Phase 1: Developer ----------
  { id:"api-request-builder", name:"API Request Composer", cat:"developer", catLabel:"Developer", icon:"code", kw:"api request example fetch http rest json local" },
  { id:"api-response-formatter", name:"API Response Formatter", cat:"developer", catLabel:"Developer", icon:"code", kw:"api response json formatter prettify" },
  { id:"cron-expression-builder", name:"Cron Expression Builder", cat:"developer", catLabel:"Developer", icon:"clock", kw:"cron schedule expression builder" },
  { id:"cron-expression-explainer", name:"Cron Expression Explainer", cat:"developer", catLabel:"Developer", icon:"clock", kw:"cron schedule expression explain fields" },
  { id:"http-status-reference", name:"HTTP Status Code Reference", cat:"developer", catLabel:"Developer", icon:"globe", kw:"http status code reference 200 404 500" },
  { id:"http-header-analyzer", name:"HTTP Header Analyzer", cat:"developer", catLabel:"Developer", icon:"code", kw:"http header request response analyzer" },
  { id:"graphql-formatter", name:"GraphQL Query Formatter", cat:"developer", catLabel:"Developer", icon:"code", kw:"graphql query format beautify" },
  { id:"json-yaml-diff", name:"JSON/YAML Diff Checker", cat:"developer", catLabel:"Developer", icon:"code", kw:"json yaml text diff compare" },
  { id:"env-variable-converter", name:"Environment Variable Converter", cat:"developer", catLabel:"Developer", icon:"code", kw:"environment variable env json key value converter" },
  { id:"regex-explanation", name:"Regex Explanation Generator", cat:"developer", catLabel:"Developer", icon:"/.*/", kw:"regex regular expression explanation constructs" },

  // ---------- Phase 1: Time & Date ----------
  { id:"meeting-time-planner", name:"Meeting Time Planner", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"meeting time planner utc duration" },
  { id:"world-clock-dashboard", name:"World Clock Dashboard", cat:"time", catLabel:"Time & Date", icon:"globe", kw:"world clock timezone multiple cities" },
  { id:"dst-calendar", name:"DST Calendar", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"daylight saving timezone dst offset" },
  { id:"sunrise-sunset", name:"Sunrise & Sunset Calculator", cat:"time", catLabel:"Time & Date", icon:"globe", kw:"sunrise sunset coordinates latitude longitude" },
  { id:"moon-phase", name:"Moon Phase Calculator", cat:"time", catLabel:"Time & Date", icon:"globe", kw:"moon phase lunar illumination date" },
  { id:"shift-schedule", name:"Shift Schedule Calculator", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"shift work schedule consecutive days" },
  { id:"time-card", name:"Time Card Calculator", cat:"time", catLabel:"Time & Date", icon:"clock", kw:"time card clock in clock out break decimal hours" },
  { id:"timezone-meeting-overlap", name:"Time Zone Meeting Overlap", cat:"time", catLabel:"Time & Date", icon:"globe", kw:"timezone meeting overlap compare cities" },
  { id:"countdown-dashboard", name:"Countdown Event Dashboard", cat:"time", catLabel:"Time & Date", icon:"timer", kw:"countdown event dashboard live seconds" },
  { id:"recurring-date-scheduler", name:"Recurring Date Scheduler", cat:"time", catLabel:"Time & Date", icon:"calendar", kw:"recurring dates interval schedule occurrences" },

  // ---------- Phase 1: Text & Language ----------
  { id:"language-detector", name:"Language Detector", cat:"text", catLabel:"Text & Language", icon:"globe", kw:"language detector script text heuristic" },
  { id:"text-summarizer", name:"Text Summarizer", cat:"text", catLabel:"Text & Language", icon:"note", kw:"text summarizer extractive summary passage" },
  { id:"sentiment-analyzer", name:"Sentiment Analyzer", cat:"text", catLabel:"Text & Language", icon:"activity", kw:"sentiment positive negative neutral text" },
  { id:"grammar-style-checker", name:"Grammar & Style Checker", cat:"text", catLabel:"Text & Language", icon:"note", kw:"grammar style checker repeated spaces weak wording" },
  { id:"word-cloud", name:"Word Cloud Generator", cat:"text", catLabel:"Text & Language", icon:"note", kw:"word cloud frequency words text" },
  { id:"keyword-extractor", name:"Keyword Extractor", cat:"text", catLabel:"Text & Language", icon:"note", kw:"keyword extraction frequency text seo" },
  { id:"readability-analyzer", name:"Readability Grade Analyzer", cat:"text", catLabel:"Text & Language", icon:"note", kw:"readability flesch grade sentence syllable" },
  { id:"text-transliteration", name:"Text Transliteration", cat:"text", catLabel:"Text & Language", icon:"code", kw:"transliteration latin accent normalization text" },
  { id:"pronunciation-guide", name:"Pronunciation Guide Generator", cat:"text", catLabel:"Text & Language", icon:"volume", kw:"pronunciation speech synthesis speak word phrase" },

  // ---------- Phase 2: Calculators ----------
  { id:"mortgage-calculator", name:"Mortgage Payment Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"mortgage payment loan interest years" },
  { id:"loan-amortization", name:"Loan Amortization Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"loan amortization principal interest months" },
  { id:"retirement-savings", name:"Retirement Savings Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"retirement savings investment return contribution" },
  { id:"investment-return", name:"Investment Return Calculator", cat:"calculators", catLabel:"Calculators", icon:"percent", kw:"investment return annualized percentage" },
  { id:"calorie-intake", name:"Calorie Intake Calculator", cat:"calculators", catLabel:"Calculators", icon:"activity", kw:"calorie intake bmr maintenance weight" },
  { id:"macro-nutrient", name:"Macro Nutrient Calculator", cat:"calculators", catLabel:"Calculators", icon:"activity", kw:"macro nutrient protein carbohydrate fat calories" },
  { id:"vat-gst", name:"VAT/GST Calculator", cat:"calculators", catLabel:"Calculators", icon:"percent", kw:"vat gst tax amount rate" },
  { id:"salary-hourly", name:"Salary-to-Hourly Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"salary hourly weekly monthly annual" },
  { id:"break-even", name:"Break-even Calculator", cat:"calculators", catLabel:"Calculators", icon:"calculator", kw:"break even fixed variable cost units revenue" },
  { id:"debt-payoff", name:"Debt Payoff Calculator", cat:"calculators", catLabel:"Calculators", icon:"bank", kw:"debt payoff interest monthly payment" },

  // ---------- Phase 2: Utilities ----------
  { id:"weather-dashboard", name:"Weather Comfort Calculator", cat:"utilities", catLabel:"Utilities", icon:"globe", kw:"weather feels like heat index wind chill temperature humidity offline" },
  { id:"air-quality-checker", name:"AQI Health Guide", cat:"utilities", catLabel:"Utilities", icon:"activity", kw:"air quality aqi health categories local offline" },
  { id:"qr-code-scanner", name:"QR Code Scanner", cat:"utilities", catLabel:"Utilities", icon:"▦", kw:"qr code scan image barcode detector" },
  { id:"barcode-scanner", name:"Barcode Scanner", cat:"utilities", catLabel:"Utilities", icon:"|||", kw:"barcode scan image code128 ean upc" },
  { id:"device-specifications", name:"Device Specification Viewer", cat:"utilities", catLabel:"Utilities", icon:"monitor", kw:"device specifications cpu memory screen browser" },
  { id:"download-speed-test", name:"Network Connection Estimate", cat:"utilities", catLabel:"Utilities", icon:"globe", kw:"network connection type downlink estimate browser no download" },
  { id:"browser-storage-analyzer", name:"Browser Storage Analyzer", cat:"utilities", catLabel:"Utilities", icon:"database", kw:"browser localstorage storage quota usage" },
  { id:"internet-ip-information", name:"Local Network Information", cat:"utilities", catLabel:"Utilities", icon:"globe", kw:"local network online status connection browser privacy no ip lookup" },
  { id:"unit-price", name:"Unit Price Calculator", cat:"utilities", catLabel:"Utilities", icon:"calculator", kw:"unit price quantity package cost" },
  { id:"url-security-checker", name:"URL Security Checker", cat:"utilities", catLabel:"Utilities", icon:"lock", kw:"url security https credentials hostname heuristic" },

  // ---------- Phase 2: Productivity ----------
  { id:"kanban-board", name:"Kanban Board", cat:"productivity", catLabel:"Productivity", icon:"note", kw:"kanban board todo in progress done tasks" },
  { id:"meeting-agenda-builder", name:"Meeting Agenda Builder", cat:"productivity", catLabel:"Productivity", icon:"calendar", kw:"meeting agenda title date items" },
  { id:"time-tracker", name:"Time Tracker", cat:"productivity", catLabel:"Productivity", icon:"clock", kw:"time tracker elapsed stopwatch local" },
  { id:"decision-matrix", name:"Decision Matrix", cat:"productivity", catLabel:"Productivity", icon:"calculator", kw:"decision matrix options weighted scores rank" },
  { id:"project-priority-matrix", name:"Project Priority Matrix", cat:"productivity", catLabel:"Productivity", icon:"target", kw:"project priority impact effort urgency" },
  { id:"meeting-notes-formatter", name:"Meeting Notes Formatter", cat:"productivity", catLabel:"Productivity", icon:"note", kw:"meeting notes format attendees decisions actions" },
  { id:"reading-list-manager", name:"Reading List Manager", cat:"productivity", catLabel:"Productivity", icon:"book", kw:"reading list unread reading finished" },
  { id:"daily-journal", name:"Daily Journal", cat:"productivity", catLabel:"Productivity", icon:"note", kw:"daily journal diary local entry" },
  { id:"goal-milestone-tracker", name:"Goal Milestone Tracker", cat:"productivity", catLabel:"Productivity", icon:"target", kw:"goal milestone target progress tracker" },
  { id:"project-cost-estimator", name:"Project Cost Estimator", cat:"productivity", catLabel:"Productivity", icon:"calculator", kw:"project cost labor materials risk overhead" },

  // ---------- Phase 2: Games ----------
  { id:"sudoku", name:"Sudoku", cat:"games", catLabel:"Games", icon:"game", kw:"sudoku number puzzle grid" },
  { id:"hangman", name:"Hangman", cat:"games", catLabel:"Games", icon:"game", kw:"hangman word guessing game" },
  { id:"crossword-puzzle", name:"Crossword Puzzle", cat:"games", catLabel:"Games", icon:"game", kw:"crossword puzzle clues words" },
  { id:"number-puzzle", name:"Number Puzzle", cat:"games", catLabel:"Games", icon:"game", kw:"number puzzle ascending sequence" },
  { id:"sliding-puzzle", name:"Sliding Puzzle", cat:"games", catLabel:"Games", icon:"game", kw:"sliding puzzle tiles 8 puzzle" },
  { id:"trivia-challenge", name:"Trivia Challenge", cat:"games", catLabel:"Games", icon:"game", kw:"trivia quiz challenge questions" },
  { id:"pattern-memory", name:"Pattern Memory", cat:"games", catLabel:"Games", icon:"activity", kw:"pattern memory sequence colors" },
  { id:"word-scramble", name:"Word Scramble", cat:"games", catLabel:"Games", icon:"game", kw:"word scramble anagram guess" },
  { id:"battleship", name:"Battleship", cat:"games", catLabel:"Games", icon:"game", kw:"battleship grid ship guessing" },
  { id:"card-matching-race", name:"Card Matching Race", cat:"games", catLabel:"Games", icon:"game", kw:"card matching race memory timer" },

  // ---------- Phase 3: Image ----------
  { id:"exif-metadata-viewer", name:"EXIF Metadata Viewer", cat:"image", catLabel:"Image", icon:"image", kw:"exif metadata jpeg png file information" },
  { id:"background-remover", name:"Background Remover", cat:"image", catLabel:"Image", icon:"scissors", kw:"background remover transparent color matching" },
  { id:"image-collage-maker", name:"Image Collage Maker", cat:"image", catLabel:"Image", icon:"image", kw:"image collage photos grid" },
  { id:"meme-caption-generator", name:"Meme Caption Generator", cat:"image", catLabel:"Image", icon:"note", kw:"meme caption text image" },
  { id:"image-annotation-tool", name:"Image Annotation Tool", cat:"image", catLabel:"Image", icon:"edit", kw:"image annotation marker note" },
  { id:"batch-image-renamer", name:"Batch Image Renamer", cat:"image", catLabel:"Image", icon:"shuffle", kw:"batch image rename filenames prefix" },
  { id:"image-border-padding", name:"Image Border & Padding", cat:"image", catLabel:"Image", icon:"crop", kw:"image border padding canvas" },
  { id:"image-upscaler", name:"AI Image Upscaler", cat:"image", catLabel:"Image", icon:"compressor", kw:"ai image upscale high quality browser" },
  { id:"pixel-art-maker", name:"Pixel Art Maker", cat:"image", catLabel:"Image", icon:"palette", kw:"pixel art grid drawing" },
  { id:"image-format-inspector", name:"Image Format Inspector", cat:"image", catLabel:"Image", icon:"image", kw:"image format mime dimensions signature" },

  // ---------- Phase 3: Audio ----------
  { id:"audio-bpm-detector", name:"Audio BPM Detector", cat:"audio", catLabel:"Audio", icon:"clock", kw:"audio bpm tempo detector" },
  { id:"audio-key-detector", name:"Audio Key Detector", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio key tonal center detector" },
  { id:"audio-loudness-analyzer", name:"Audio Loudness Analyzer", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio loudness peak rms dbfs" },
  { id:"audio-loudness-normalizer", name:"Audio Loudness Normalizer", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio loudness normalize peak dbfs wav" },
  { id:"podcast-chapter-builder", name:"Podcast Chapter Builder", cat:"audio", catLabel:"Audio", icon:"note", kw:"podcast chapter markers timestamps" },
  { id:"multi-track-audio-mixer", name:"Multi-Track Audio Mixer", cat:"audio", catLabel:"Audio", icon:"paperclip", kw:"audio mixer multitrack combine" },
  { id:"audio-looper", name:"Audio Looper", cat:"audio", catLabel:"Audio", icon:"shuffle", kw:"audio loop repeats wav" },
  { id:"audio-room-reverb", name:"Audio Room Reverb", cat:"audio", catLabel:"Audio", icon:"volume", kw:"audio reverb room decay mix" },
  { id:"audio-pitch-monitor", name:"Vocal Pitch Monitor", cat:"audio", catLabel:"Audio", icon:"activity", kw:"vocal pitch microphone frequency note" },
  { id:"audio-transcription-translator", name:"Speech Transcription", cat:"audio", catLabel:"Audio", icon:"volume", kw:"speech transcription microphone browser recognition" },

  // ---------- Phase 4: PDF ----------
  { id:"pdf-table-extractor", name:"PDF Table Extractor", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf table text rows csv extractor" },
  { id:"pdf-link-extractor", name:"PDF Link Extractor", cat:"pdf", catLabel:"PDF", icon:"link", kw:"pdf links url annotations extractor" },
  { id:"pdf-attachment-extractor", name:"PDF Attachment Extractor", cat:"pdf", catLabel:"PDF", icon:"paperclip", kw:"pdf embedded attachment extractor" },
  { id:"pdf-form-field-finder", name:"PDF Form Field Finder", cat:"pdf", catLabel:"PDF", icon:"edit", kw:"pdf form field finder interactive widget" },
  { id:"pdf-form-filler", name:"PDF Form Filler", cat:"pdf", catLabel:"PDF", icon:"edit", kw:"pdf fill text form fields" },
  { id:"pdf-text-redactor", name:"PDF Text Redactor", cat:"pdf", catLabel:"PDF", icon:"lock", kw:"pdf text redact privacy remove" },
  { id:"pdf-compare", name:"PDF Compare", cat:"pdf", catLabel:"PDF", icon:"shuffle", kw:"pdf compare text differences" },
  { id:"pdf-page-size-normalizer", name:"PDF Page Size Normalizer", cat:"pdf", catLabel:"PDF", icon:"crop", kw:"pdf page size a4 letter legal normalize" },
  { id:"pdf-scan-deskewer", name:"PDF Scan Deskewer", cat:"pdf", catLabel:"PDF", icon:"rotate", kw:"pdf scan deskew straighten image" },
  { id:"pdf-batch-page-exporter", name:"PDF Batch Page Exporter", cat:"pdf", catLabel:"PDF", icon:"image", kw:"pdf export batch pages png jpg" },
];

KE.CATEGORY_ORDER = [
  { id:"audio", label:"Audio" },
  { id:"video", label:"Video" },
  { id:"student", label:"Student" },
  { id:"developer", label:"Developer" },
  { id:"image", label:"Image" },
  { id:"pdf", label:"PDF" },
  { id:"calculators", label:"Calculators" },
  { id:"time", label:"Time & Date" },
  { id:"text", label:"Text & Language" },
  { id:"productivity", label:"Productivity" },
  { id:"games", label:"Games" },
  { id:"utilities", label:"Utilities" },
];

KE.getTool = function(id){ return KE.Registry.find(t => t.id === id); };

KE.Search = (function(){
  let modal, input, results, resultsLabel, selectedIndex = 0, currentMatches = [], searchIndex = null;

  function getIndex(){
    if(!searchIndex){
      searchIndex = KE.Registry.map(t => ({
        t,
        nameLower: t.name.toLowerCase(),
        catLower: t.catLabel.toLowerCase(),
        kwLower: (t.kw || "").toLowerCase(),
      }));
    }
    return searchIndex;
  }

  function score(entry, q){
    if(entry.nameLower === q) return 100;
    if(entry.nameLower.startsWith(q)) return 80;
    if(entry.nameLower.includes(q)) return 60;
    if(entry.kwLower.includes(q)) return 40;
    if(entry.catLower.includes(q)) return 20;
    return 0;
  }

  function filter(q){
    const trimmed = q ? q.trim().toLowerCase() : "";
    if(!trimmed) return KE.Registry.slice(0, 8);
    const matches = [];
    const index = getIndex();
    for(let i = 0; i < index.length; i++){
      const s = score(index[i], trimmed);
      if(s > 0) matches.push({ t: index[i].t, s });
    }
    matches.sort((a,b) => b.s - a.s);
    return matches.map(x => x.t);
  }

  function renderResults(q){
    currentMatches = filter(q);
    selectedIndex = 0;
    if(resultsLabel){
      resultsLabel.textContent = q && q.trim()
        ? `${currentMatches.length} matching ${currentMatches.length === 1 ? "tool" : "tools"}`
        : "Quick index";
    }
    if(currentMatches.length === 0){
      results.innerHTML = `<div class="search-empty">No tools found for "${KE.Utils.escapeHtml(q)}"</div>`;
      return;
    }
    results.innerHTML = currentMatches.map((t, i) => `
      <div class="search-result-item${i===0?' selected':''}" data-id="${t.id}">
        <div class="ico">${KE.Icons.svg(t.icon)}</div>
        <div class="search-result-copy">
          <div class="search-result-name">${KE.Utils.escapeHtml(t.name)}</div>
          <div class="meta">${KE.Utils.escapeHtml(t.catLabel)}</div>
        </div>
        <span class="search-result-arrow" aria-hidden="true">›</span>
      </div>`).join("");
  }

  function open(){
    if(!modal) build();
    modal.classList.remove("hidden");
    input.value = "";
    input.focus();
    renderResults("");
  }

  function close(){
    if(modal) modal.classList.add("hidden");
  }

  function build(){
    modal = document.createElement("div");
    modal.className = "modal-overlay hidden";
    modal.id = "search-overlay";
    modal.innerHTML = `
      <div class="search-modal" role="dialog" aria-modal="true" aria-label="Search tools">
        <div class="search-modal-head">
          <div class="search-input-wrap">
            <span class="search-input-ico" aria-hidden="true">${KE.Icons.svg("search")}</span>
            <input type="text" placeholder="Search tools (JSON, PDF, SGPA, QR...)" aria-label="Search tools" />
          </div>
          <button type="button" class="search-close-btn" aria-label="Close search">✕</button>
        </div>
        <div class="search-results-label">Quick index</div>
        <div class="search-results"></div>
        <div class="search-modal-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>Enter</kbd> Open</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </div>`;
    document.body.appendChild(modal);
    input = modal.querySelector("input");
    results = modal.querySelector(".search-results");
    resultsLabel = modal.querySelector(".search-results-label");
    const closeBtn = modal.querySelector(".search-close-btn");

    results.addEventListener("click", (e) => {
      const item = e.target instanceof Element ? e.target.closest(".search-result-item") : null;
      if(!item) return;
      close();
      KE.Router.navigate(item.dataset.id);
    });
    modal.addEventListener("click", (e) => { if(e.target === modal) close(); });
    if(closeBtn) closeBtn.addEventListener("click", close);
    input.addEventListener("input", KE.Utils.debounce(() => renderResults(input.value), 80));
    input.addEventListener("keydown", (e) => {
      if(e.key === "Escape"){ close(); }
      else if(e.key === "ArrowDown"){ e.preventDefault(); move(1); }
      else if(e.key === "ArrowUp"){ e.preventDefault(); move(-1); }
      else if(e.key === "Enter"){
        e.preventDefault();
        const t = currentMatches[selectedIndex];
        if(t){ close(); KE.Router.navigate(t.id); }
      }
    });
  }

  function move(dir){
    if(currentMatches.length === 0) return;
    selectedIndex = KE.Utils.clamp(selectedIndex + dir, 0, currentMatches.length - 1);
    results.querySelectorAll(".search-result-item").forEach((n, i) => {
      n.classList.toggle("selected", i === selectedIndex);
    });
    const sel = results.children[selectedIndex];
    if(sel) sel.scrollIntoView({ block:"nearest" });
  }

  function init(){
    document.addEventListener("keydown", (e) => {
      if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"){
        e.preventDefault();
        open();
      }
    });
  }

  return { init, open, close, filter };
})();
