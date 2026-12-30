
let recognition;

let statusText;
let heardText;
let stepText;
let moveText;
let talkButton;

let listening = false;
let stage = 0;

let currentMove = {};

const stageNames = [
    "piece",
    "starting file (a-h)",
    "starting rank (1-8)",
    "the word 'to'",
    "destination file (a-h)",
    "destination rank (1-8)",
    "special function"
];

const fileAliases = {
    a: ["a", "ay", "alpha"],
    b: ["b", "bee", "be", "bravo"],
    c: ["c", "see", "sea", "charlie"],
    d: ["d", "dee", "delta"],
    e: ["e", "ee", "echo"],
    f: ["f", "eff", "foxtrot"],
    g: ["g", "gee", "golf"],
    h: ["h", "aitch", "haitch"]
};

const rankAliases = {
    "1": ["1", "one", "won"],
    "2": ["2", "two", "too"],
    "3": ["3", "three"],
    "4": ["4", "four", "for"],
    "5": ["5", "five"],
    "6": ["6", "six"],
    "7": ["7", "seven"],
    "8": ["8", "eight", "ate"]
};

const specialOptions = [
    {
        value: "castle kingside",
        phrases: ["castle kingside", "kingside castle", "king side castle"]
    },
    {
        value: "castle queenside",
        phrases: ["castle queenside", "queenside castle", "queen side castle"]
    },
    {
        value: "en passant",
        phrases: ["en passant", "in passant"]
    },
    {
        value: "promote to queen",
        phrases: ["promote to queen", "queen promotion"]
    },
    {
        value: "promote to rook",
        phrases: ["promote to rook", "rook promotion"]
    },
    {
        value: "promote to bishop",
        phrases: ["promote to bishop", "bishop promotion"]
    },
    {
        value: "promote to knight",
        phrases: ["promote to knight", "knight promotion"]
    },
    {
        value: "capture",
        phrases: ["capture", "take"]
    },
    {
        value: "none",
        phrases: ["none", "no special", "nothing", "normal"]
    },
    {
        value: "castle",
        phrases: ["castle"]
    }
];

//the seven checkers
const checkers = [
    checkPiece,
    checkFile,
    checkRank,
    checkTo,
    checkFile,
    checkRank,
    checkSpecial
];

function setup() {
    noCanvas();

    statusText = createP("Ready!");
    heardText = createP("Nothing yet.");
    stepText = createP("");
    moveText = createP("No completed moves yet.");

    talkButton = createButton("Speak next part");
    talkButton.mousePressed(startListening);

    // detect browser speech recognition support
    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        statusText.html(
            "Speech recognition is not supported in this browser."
        );

        talkButton.attribute("disabled", "");
        return;
    }

    // create speech recognition
    recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    // when speech is recognized
    recognition.onresult = function(event) {
        let result = event.results[event.resultIndex][0].transcript;

        heardText.html("You said: " + result);

        processStage(result);
    };
    recognition.onerror = function(event) {
        setStatus("Speech error: " + event.error);
    };

    recognition.onend = function() {
        listening = false;
        if (currentStatus.startsWith("Listening")) {
            updateStageDisplay();
        }
    };

    updateStageDisplay();
}

// status
let currentStatus = "";

function setStatus(message) {
    currentStatus = message;
    statusText.html(message);
}

function startListening() {
    if (!recognition || listening) return;

    listening = true;

    setStatus("Listening for " + stageNames[stage] + "...");

    try {
        recognition.start();
    } catch (error) {
        listening = false;
        setStatus("Couldn't start microphone.");
    }
}

function updateStageDisplay() {
    stepText.html(
        "Step " + (stage + 1) + " / 7: " + stageNames[stage]
    );

    setStatus(
        "Ready! :D Tap the button and say " + stageNames[stage] + "."
    );
}

function processStage(input) {
    let result = checkers[stage](input);
    if (result === null) {
        setStatus(
            "Couldn't identify that. Please try " + stageNames[stage] + " again."
        );

        return;
    }

    switch (stage) {
        case 0:
            currentMove.piece = result;
            break;

        case 1:
            currentMove.fromFile = result;
            break;

        case 2:
            currentMove.fromRank = result;
            break;

        case 3:
            //"to"
            break;

        case 4:
            currentMove.toFile = result;
            break;

        case 5:
            currentMove.toRank = result;
            break;

        case 6:
            currentMove.special = result;
            break;
    }

    stage++;

    if (stage === 7) {
        finishMove();
    } else {
        updateStageDisplay();
    }
}

// display move
function finishMove() {
    const completedMove = {
        piece: currentMove.piece,
        from: currentMove.fromFile + currentMove.fromRank,
        to: currentMove.toFile + currentMove.toRank,
        special: currentMove.special
    };

    console.log("Completed move:", completedMove);

    moveText.html(
        "Completed move: " +
        completedMove.piece + " " +
        completedMove.from + " to " +
        completedMove.to + " (" +
        completedMove.special + ")"
    );

    // prepare for next move
    currentMove = {};
    stage = 0;

    updateStageDisplay();
}

function normalizeSpeech(input) {
    return input
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .trim()
        .replace(/\s+/g, " ");
}

// CHECK PIECE
function checkPiece(input) {
    const pieces = [
        "pawn",
        "knight",
        "bishop",
        "rook",
        "queen",
        "king"
    ];

    const words = normalizeSpeech(input).split(" ");

    let bestMatch = null;
    let bestDistance = Infinity;

    for (let word of words) {
        for (let piece of pieces) {
            let distance = levenshtein(word, piece);

            if (distance < bestDistance) {
                bestDistance = distance;
                bestMatch = piece;
            }
        }
    }

    // allow small recognition mistakes
    if (bestDistance <= 2) {
        return bestMatch;
    }

    return null;
}

// compare how similar two words are
function levenshtein(a, b) {
    const matrix = [];

    for (let i = 0; i <= a.length; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= b.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;

            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }

    return matrix[a.length][b.length];
}

//file, abcdefgh
function checkFile(input) {
    const words = normalizeSpeech(input).split(" ");

    for (let letter in fileAliases) {
        if (words.some(word => fileAliases[letter].includes(word))) {
            return letter;
        }
    }

    return null;
}

//rank, 12345678
function checkRank(input) {
    const words = normalizeSpeech(input).split(" ");

    for (let rank in rankAliases) {
        if (words.some(word => rankAliases[rank].includes(word))) {
            return rank;
        }
    }

    return null;
}

//connect
function checkTo(input) {
    const words = normalizeSpeech(input).split(" ");

    if (words.some(word => ["to", "too", "two"].includes(word))) {
        return "to";
    }

    return null;
}

//special function if needed
function checkSpecial(input) {
    const phrase = normalizeSpeech(input);

    for (let option of specialOptions) {
        for (let alias of option.phrases) {
            if (phrase === alias || phrase.includes(alias)) {
                return option.value;
            }
        }
    }

    return null;
}
