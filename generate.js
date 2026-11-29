const fs = require("fs");
const path = require("path");
const axios = require("axios");
const OUTPUT = "../kiosk";
const DOGS_DIR = path.join(OUTPUT, "dogs");
const shelterId = "672d68c821fd26b8a1017fa3";
const LOGO_URL = "https://lirp.cdn-website.com/5e4917b7/dms3rep/multi/opt/Daniel+Dog+Trainer+-+5+%283%29-1920w.PNG";

function setupFolders(){
    if(!fs.existsSync(OUTPUT))
        fs.mkdirSync(OUTPUT);

    if(fs.existsSync(DOGS_DIR)){
        fs.rmSync(DOGS_DIR,{recursive:true, force:true, maxRetries:10, retryDelay:300});
    }

    fs.mkdirSync(DOGS_DIR,{
        recursive:true
    });

    for(const f of ["index.html", "logo.png"]){
        const p = path.join(OUTPUT,f);
        if(fs.existsSync(p))
            fs.unlinkSync(p);
    }
}

async function download(url,file){
    const r = await axios.get(url,{
        responseType:"arraybuffer"
    });

    fs.writeFileSync(file,r.data);
}


function makeDogPage(data,images){
	const record = data?.animal || data;

	const animal = {
		...record,
		needs: record.needs || record.fields?.needs || "",
		animal_status: data?.animal_status || record.animal_status || "",
		description: record.description || ""
	};

	const weights = Array.isArray(animal.weights)
		? animal.weights
		: animal.weight
			? [animal.weight]
			: [];

	const latestWeight = weights[0] || {};

	const weightText = latestWeight.weight != null
		? " | " + latestWeight.weight + " " + (latestWeight.unit || "")
		: "";

	return `
	<!DOCTYPE html>
	<html>
		<head>
			<meta charset="UTF-8">
			<title>${animal.animal_name}</title>
			<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
			<link rel="icon" type="image/x-icon" href="../../logo.png">
			<style>
				*{
					box-sizing:border-box;
					user-select:none;
					-webkit-user-select:none;
				}
				html,body{
					margin:0;
					height:100%;
					width:100%;
					overflow:hidden;
					background:#030607;
					color:white;
					font-family:Arial,Helvetica,sans-serif;
				}
				.page{
					height:100vh;
					width:100vw;
					display:flex;
					flex-direction:column;
					padding:25px;
				}
				.header{
					height:20vh;
					display:grid;
					grid-template-columns:220px 1fr 170px 80px;
					align-items:center;
					gap:20px;
					z-index:50;
				}
				.headerCenter{
					display:grid;
					grid-template-rows: 1fr 1fr;
					alight-content:center;
					justify-items:center;
				}
				.headerCenter > :nth-child(2){
					max-width:40vw;
					width:100%;
					justify-self:center;
					text-align:center;
					text-wrap:balance;
				}
				.content{
					flex:1;
					display:grid;
					grid-template-columns:auto 1fr;;
					min-height:0;
					gap:20px;
				}
				.logo{
					height:180px;
					object-fit:contain;
					margin-left:100px;
				}
				.title{
					text-align:center;
					font-weight:bold;
					white-space:nowrap;
					overflow:hidden;
					font-size:72px;
				}
				.needs{
					text-alight:center;
					font-size:22px;
				}
				.qr{
					background:white;
					padding:8px;
					width:max-content;
					justify-self:center;
				}
				.close{
					width:70px;
					height:70px;
					border-radius:50%;
					background:#222;
					display:flex;
					align-items:center;
					justify-content:center;
					font-size:50px;
					cursor:pointer;
					z-index:999;
				}
				.photoArea{
					position:relative;
					display:flex;
					align-items:center;
					justify-content:center;
					aspect-ratio:1 / 1;
					height:75vh;
				}
				.photo {
					display: block;
					overflow: hidden;
					width: 90%;
					height: 70vh;
					max-width: 90%;
					max-height: 70vh;
					object-fit: cover;
					border-radius:60px;
					filter: drop-shadow(0px 0px 25px #ff8da1);
				}
				.photo.Male {
					filter: drop-shadow(0px 0px 25px #7fdcff) !important;
				}

				photo.Female {

				}
				.arrow{
					position:absolute;
					top:50%;
					transform:translateY(-50%);
					font-size:90px;
					cursor:pointer;
					user-select:none;
					z-index:10;
				}
				.left{
					left:0;
				}
				.right{
					right:0;
				}
				.info{
					padding:20px;
					overflow:hidden;
					display:flex;
					flex-direction:column;
				}
				.meta{
					font-size:28px;
				}
				.bio{
					flex:1;
					overflow:hidden;
					white-space:pre-line;
				}
				.lightbox {
					display:none;
					position:fixed;
					inset:0;
					background:rgba(0,0,0,0.85);
					z-index:99999;
					alight-items:center;
					justify-content:center;
					padding:40px;
				}
				.lightbox img {
					max-width:95vw;
					max-height:95vw;
					object-fit:contain;
					border:8px solid white;
					border-radius:20px;
					background:white;
					box-shadow:00 0 30px rbga(0,0,0,0.5);
				}
				.status {
					display:inline-block;
					padding: 4px 10px;
					margin-left: 10px;
					margin-bottom:4px;
					vertical-align: middle;

					border: 2px solid #946f54;
					border-radius: 9999px;

					background: #d4c5a4;
					color: #030607;
					font-size:0.65em;
					font-weight:600;
					text-transform: uppercase;
				}

			</style>
		</head>
		<body>
			<div class="page">
				<div class="header">
					<img class="logo" src="../../logo.png">
					<div class="headerCenter">
						<div class="title">${animal.animal_name}</div>
						<div class="needs">${animal.needs}</div>
					</div>
					<div id="qr" class="qr"></div>
					<div class="close" onclick="goHome()">✕</div>
				</div>
				<div class="content">
					<div class="photoArea">
						<div class="arrow left" onclick="prev()">❮</div>
						<img id="photo" class="photo ${animal.gender}" onclick="openLightbox()">
						<div class="arrow right" onclick="next()">❯</div>
					</div>
					<div class="info">
						<div class="meta">
							<h2>${animal.breed || ""}</h2>
							<p>${animal.gender || ""}${animal.age ? " | " + animal.age : ""}${weightText}<span id="status" class="status">${animal.animal_status}</span></p>
						</div>
						<div id="bio" class="bio">
							${animal.description}
						</div>
					</div>
				</div>
			</div>
			<div id="lightbox" class="lightbox">
				<img id="lightboxPhoto">
			</div>

			<script>

				if(document.getElementById("status").innerHTML=="Available")
					document.getElementById("status").remove();
				const photos =
				${JSON.stringify(images)};
				let index=0;
				function show(){
					document.getElementById("photo").src = photos[index];
				}

				function next(){
					index++;
					if(index>=photos.length)
					index=0;
					show();
				}
				function prev(){
					index--;
					if(index<0)
						index=photos.length-1;
					show();
				}

				function goHome(){
					location.href="../../index.html";
				}

				new QRCode(
					document.getElementById("qr"),{text:"${animal.adoption_url}", width:130, height:130});
				function fitTextWidth(el,max,min){
					let size=max;
					el.style.fontSize=size+"px";
					while(el.scrollWidth > el.clientWidth && size > min){
						size--;
						el.style.fontSize=size+"px";
					}
				}
				function fitTextHeight(el,max,min){
					let size=max;
					el.style.fontSize=size+"px";
					while(el.scrollHeight > el.clientHeight && size > min){
						size--;
						el.style.fontSize=size+"px";
					}
				}
				fitTextWidth(document.querySelector(".title"),72,20);
				fitTextHeight(document.querySelector(".bio"),34,12);

				let timer;
				function resetTimer(){
					clearTimeout(timer);
					timer=setTimeout(goHome,60000);
				}

				["click","mousemove","touchstart","keydown"].forEach(e=>{
					document.addEventListener(e,resetTimer);
				});

				resetTimer();
				show();
				function openLightbox(){
					document.getElementById("lightboxPhoto").src = document.getElementById("photo").src;
					document.getElementById("lightbox").style.display="flex";
				}
				document.getElementById("lightbox").onclick=function(){
					this.style.display="none";
				}

			</script>
		</body>
	</html>
	`;
}

function makeHome(cards){
return `
<!DOCTYPE html>
<html>
	<head>
	<meta charset="UTF-8">
	<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
	<link rel="icon" type="image/x-icon" href="logo.png">

	<style>
		*{box-sizing:border-box;}
			html,body{
			margin:0;
			height:100%;
			overflow:hidden;
			background:#030607;
			color:white;
			font-family:Arial,Helvetica,sans-serif;
		}

		.page{
			height:100vh;
			display:flex;
			flex-direction:column;
			padding:25px 35px;
		}

		.header{
			height:140px;
			display:grid;
			grid-template-columns:160px 1fr 160px;
			align-items:center;
			gap:20px;
			flex-shrink:0;
		}

		.logo{
			height:150px;
			object-fit:contain;
			margin-left:100px;
		}

		.title{
			text-align:center;
			font-size:72px;
			font-weight:bold;
		}

		.qrlogo{
			background:white;
			border:10px;
			padding:10px;
			justify-self:end;
			margin-right:100px;
		}

		.quiz {
			position:fixed;
			left:-8px;
			bottom:0px;
			width:180px;
			height:300px;
			background:rgba(212,197,164,0.75);
			border-radius:0 50px 50px 0;
			border: 8px solid #946f54;
			z-index:999999;

			display:flex;
			flex-direction:column-reverse;
			justify-content:center;
			align-items:center;
			flex-wrap:nowrap;
			gap: 12px;
			padding-bottom:15px;
			box-sizing:border-box;
		}

		.qrquiz > img{
			order:2;
			background:white;
			border:10px;
			padding:10px;
			width:140px;
			height:140px;
			display:flex;
			justify-content:center;
			align-items:center;
		}

		.quiztxt {
			color:#2c3a3c;
			order:1;
			font-weight:bold;
			text-align:center;
			font-size:26px;
			display:flex;
		}

		.carousel{
			flex:1;
			position:relative;
			overflow:hidden;
			display:flex;
			align-items:center;
			padding:0 90px;
			touch-action:none;
			z-index=50;
		}

		.track{
			display:flex;
			gap:25px;
			transition:transform .45s ease;
		}

		.card{
			width: calc((100vw - 220px - 90px - 100px + 10px) / 5);
			max-width:360px;
			min-width:260px;
			height:70vh;
			background:#2c3a3c;
			border-radius:20px;
			overflow:hidden;
			flex-shrink:0;
			display:flex;
			flex-direction:column;
			text-align:center;
			opacity:0;
			transform:scale(0);
			transform-origin:center center;
			transition:
				transform .45s ease,
				opacity .45s ease;
		}

		.card.Male{
			box-shadow: 0px 0px 25px #7fdcff;
		}

		.card.Female{
			box-shadow: 0px 0px 25px #ff8da1;
		}

		.card.active{
			margin-left:25px;
			margin-right:25px;
			opacity:1;
			transform:scale(1.08);
		}

		.card.inner{
			opacity:.6;
			transform:scale(1);
		}

		.card.outer{
			opacity:.4;
			transform:scale(.8);
		}

		.card img{
			width:100%;
			height:calc(70vh - 90px);
			object-fit:cover;
			pointer-events:none;
		}

		.name{
			flex:1;
			display:flex;
			align-items:center;
			justify-content:center;
			font-size:40px;
			font-weight:bold;
			padding:10px;
		}

		a,
		a:visited,
		a:hover,
		a:active{
			color:white;
			text-decoration:none;
		}

		.nav{
			position:absolute;
			top:50%;
			transform:translateY(-50%);
			width:100px;
			height:100px;
			border-radius:50%;
			background:#2c3a3c;
			display:flex;
			align-items:center;
			justify-content:center;
			font-size:65px;
			z-index:99;
			cursor:pointer;
		}

		.left{left:15px;}
		.right{right:15px;}

		</style>
	</head>

	<body>
		<div class="page">
			<div class="header">
				<img class="logo" src="logo.png">
				<div class="title">ADOPTABLE DOGS</div>
				<div id="homeqr" class="qrlogo"></div>
			</div>

			<div class="carousel">
				<div class="nav left" onclick="move(-1)">❮</div>
				<div id="track" class="track">
					${cards.join("\n")}
				</div>
				<div class="nav right" onclick="move(1)">❯</div>
			</div>
		</div>
<!--
		<div class="quiz">
			<div class="quiztxt toptxt">Adoption<br>Readiness Quiz</div>
			<div id="quizqr" class="qrquiz"></div">
		</div>
-->

	<script>
		new QRCode(document.getElementById("homeqr"),{
			text:"http://www.fishysfriendsrescue.com",
			width:120,
			height:120
		});

		/*
		new QRCode(document.getElementById("quizqr"),{
			text:"http://docs.google.com/forms/d/e/1FAIpQLSdo758pKkLuZ8D-lGJ3N32ERULBlMg10XaNwSlmyYszpAPexg/viewform?embedded=true",
			width:120,
			height:120
		});
		*/

		const track=document.getElementById("track");
		function updateActive(){
			let cards=document.querySelectorAll(".card");
			cards.forEach(c=>{
				c.classList.remove("active");
				c.classList.remove("inner");
				c.classList.remove("outer");
			});
			cards[0].classList.add("outer");
			cards[1].classList.add("inner");
			cards[2].classList.add("active");
			cards[3].classList.add("inner");
			cards[4].classList.add("outer");
		}

		function move(dir){
			let card = document.querySelector(".card");
			let step = card.offsetWidth+25;

			let cards = document.querySelectorAll(".card");

			cards.forEach(c=>{
				c.classList.remove("active");
				c.classList.remove("inner");
				c.classList.remove("outer");
			});

			if(dir > 0){
				cards[1].classList.add("outer");
				cards[2].classList.add("inner");
				cards[3].classList.add("active");
				cards[4].classList.add("inner");
				cards[5].classList.add("outer");

			}else{
				cards[0].classList.add("inner");
				cards[1].classList.add("active");
				cards[2].classList.add("inner");
				cards[3].classList.add("outer");
			}

			// slide
			track.style.transition = "transform .45s ease";
			track.style.transform = "translateX("+(-step*dir)+"px)";

			setTimeout(()=>{
				if(dir>0){
					track.appendChild(
					track.firstElementChild
					);
				}
				else {
					track.insertBefore(
						track.lastElementChild,
						track.firstElementChild
					);
				}

				track.style.transition="none";
				track.style.transform="translateX(0)";
				updateActive();
			},450);
		}

		updateActive();

		let startX=0;
		let startY=0;

		const carousel=document.querySelector(".carousel");

		carousel.addEventListener("pointerdown",e=>{
			startX=e.clientX;
			startY=e.clientY;
		});

		carousel.addEventListener("pointerup",e=>{
			let dx=e.clientX-startX;
			let dy=e.clientY-startY;
			if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)){
				e.preventDefault();
				if(dx<0){
					move(1);
				}
				else{
					move(-1);
				}
			}
		});

		function fitText(el,max,min){
			let size=max;
			el.style.fontSize=size+"px";
			while(el.scrollWidth > el.clientWidth && size > min){
				size--;
				el.style.fontSize=size+"px";
			}
		}

		document.querySelectorAll(".name")
		.forEach(name=>{
			fitText(name,72,20);
		});

		let idleTimer;
		let autoTimer;
		function resetIdle(){
			clearTimeout(idleTimer);
			clearInterval(autoTimer);
			idleTimer = setTimeout(()=>{
				autoTimer = setInterval(()=>{
					move(1);
				},5000);
			},25000);
		}
		[
			"pointerdown",
			"pointermove",
			"keydown",
			"wheel"
		].forEach(event=>{
			document.addEventListener(
				event,
				resetIdle
			);
		});
		resetIdle();


		let taps = 0;
		let lastTap = 0;

		function kioskEscape(x, y) {
			if (x < 100 && y < 100) {
				const now = Date.now();

				taps = (now - lastTap < 1000) ? taps + 1 : 1;
				lastTap = now;

				console.log("escape taps:", taps);

				if (taps >= 7) {
					taps = 0;
					fetch("http://localhost:3001/exit");
				}
			}
		}

		document.addEventListener("touchstart", e => {
			kioskEscape(e.touches[0].clientX, e.touches[0].clientY);
		});

		</script>

	</body>
</html>
`;
}

function makeHelper(){

	const toolsDir = "../kiosk-tools";

	if(!fs.existsSync(toolsDir)){
		fs.mkdirSync(toolsDir);
	}

	fs.writeFileSync(
		path.join(toolsDir,"kiosk-control.js"),
		`
		const http = require("http");
		const { exec } = require("child_process");

		http.createServer((req,res) => {
			console.log("REQUEST: ", req.url);

			res.setHeader("Access-Control-Allow-Origin","*");

			if(req.url.startsWith("/exit")) {
				console.log("EXIT RECIEVED");
				res.end("exiting...");
				exec("pkill -f chromium",  (err) => {
					if(err) {
						console.log("Chromium cleanup:", err.message);
					} else {
						console.log("Chromium Terminated.");
					}
				});

				exec("pkill -f npx", (err) => {
					if (err) {
						console.log("Server cleanup:");
					} else {
						console.log("Serve terminatod.");
					}
				});

			return;
		}

		res.end("ok.");

		}).listen(3001);

		console.log("Kiosk control running on port 3001");
		`
	);
}


function makeLauncher(){
        fs.writeFileSync(
                "../start-kiosk.sh",
                `
                #!/bin/bash

                #reset usb
                sleep 2
                echo "1-4" | sudo tee /sys/bus/usb/drivers/usb/unbind
                sleep 1
                echo "1-4" | sudo tee /sys/bus/usb/drivers/usb/bind

                #run kiosk
                cd /opt/ffrkiosk/kiosk || exit 1

                node /opt/ffrkiosk/kiosk-tools/kiosk-control.js &
                CONTROL=$!

		serve -l 3000 &
                #npx serve -l 3000 &
                SERVER=$!

                #autohide mouse
                unclutter -idle 0.1 -root &

                sleep 2

                chromium --kiosk --no-first-run --no-default-browser-check http://127.0.0.1:3000

                #cleanup
                kill $CONTROL 2>/dev/null
                kill $SERVER 2>/dev/null
                pkill -f "npx serve"
                `
                );

}


async function main(){
	const { execSync } = require('child_process');

	try {
		execSync('ping -c1 -w2 8.8.8.8', {stdio:'ignore'});
	} catch {
		execSync('echo "NO INTERNET."', {
			stdio: 'inherit'
		});
		process.exit(1);
	}

	setupFolders();
	makeHelper();
	makeLauncher();

	console.log("Downloading logo...");
	await download(LOGO_URL, path.join(OUTPUT,"logo.png"));

	console.log("Fetching animals...");

	const res = await axios.post(
		`https://adopt.animalsfirst.com/get-animals/${shelterId}?&species=dog`,
		{
			filters:{},
			search:"",
			display:"grid",
			status:""
		}
	);

	const animals = res.data.data;

	console.log(`Found ${animals.length} dogs`);

	let cards=[];

	for(const [i,animal] of animals.entries()){

		const id = animal._id?.$oid || animal._id;

		console.log(`[${i+1}/${animals.length}] Fetching ${animal.animal_name}`);

		// Fetch the full animal record
		const detailRes = await axios.get(
			`https://adopt.animalsfirst.com/app/animal/${shelterId}/${id}`
		);

		const detail = detailRes.data;
		const fullAnimal = detail.animal;

		if(!fullAnimal){
			throw new Error(`No detailed animal data returned for ${animal.animal_name}`);
		}

		// Normalize the detailed record for the existing page generator
		const dog = {
			...fullAnimal,
			animal_name: fullAnimal.animal_name || animal.animal_name,
			animal_status: detail.animal_status || animal.animal_status,
			gender: fullAnimal.gender || animal.gender,
			age: fullAnimal.age || animal.age,
			breed: fullAnimal.breed || animal.breed,
			needs: fullAnimal.fields?.needs || animal.needs || "",
			description: fullAnimal.description || "",
			weights: fullAnimal.weights || [],
			adoption_url: `https://adopt.animalsfirst.com/animal/${shelterId}/${id}`
		};

		console.log(`STATUS: ${dog.animal_status}`);
		console.log(`BIO: ${dog.description ? "Found" : "Missing"}`);

		const folder = path.join(DOGS_DIR,id);
		const imgDir = path.join(folder,"images");

		fs.mkdirSync(imgDir,{recursive:true});

		let imgs=[];

		// Detailed API returns photo URLs directly
		const photos = dog.photos?.length
			? dog.photos
			: (dog.images || []).map(img => img.photo).filter(Boolean);

		for(let j=0;j<photos.length;j++){

			const url = typeof photos[j] === "string"
				? photos[j]
				: photos[j].photo;

			if(!url) continue;

			console.log(`   Photo ${j+1}/${photos.length}`);

			const file = `${imgs.length+1}.jpg`;

			await download(url, path.join(imgDir,file));

			imgs.push(`${id}/images/${file}`);
		}

		// Generate individual dog page
		fs.writeFileSync(
			path.join(folder,"index.html"),
			makeDogPage(dog,imgs)
		);

		// Generate carousel card
		cards.push(`
			<a href="dogs/${id}/index.html">
				<div class="card ${dog.gender}">
					<img src="dogs/${id}/images/1.jpg">
					<div class="name">
						${dog.animal_name}
					</div>
				</div>
			</a>
		`);
	}

	fs.writeFileSync(
		path.join(OUTPUT,"index.html"),
		makeHome(cards)
	);

	console.log("Kiosk generated.");
}


main().catch(console.error);
