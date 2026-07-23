PS C:\Users\Admin\Downloads\Data-WareHouse-main> Get-Process -Name node -ErrorAction SilentlyContinue | Stop-Process -Force; node "c:\Users\Admin\Downloads\Data-WareHouse-main\Data-WareHouse-main\src\server.js"


Username	Password	Quyền
manager	hashed_pw_123	MANAGER (toàn quyền)
staff	hashed_pw_123	STAFF