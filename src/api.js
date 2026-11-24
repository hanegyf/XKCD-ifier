export function requestJSON(url) { // get json from link
    return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
            method: "GET",
            url: url,
            responseType: "json",
            timeout: 15000,

            onload: (response) => {
                if (response.status >= 200 && response.status < 300) {
                    resolve(response.response);
                } else {
                    reject(new Error(`HTTP ${response.status}: ${url}`));
            }
        },
            onerror: () => reject(new Error(`Network error: ${url}`)),
            ontimeout: () => reject(new Error(`Request timed out: ${url}`))
        });
    });
}


export function requestBlob(url) { // get blob for file bc wikipedia angry abt xkcd images
    return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
            method: "GET",
            url: url,
            responseType: "blob",
            timeout: 15000,

            onload: (response) => {
                if (response.status >= 200 && response.status < 300) {
                    resolve(response.response);
                } else {
                    reject(new Error(`HTTP ${response.status}: ${url}`));
                }
            },

            onerror: () => reject(new Error(`Network error: ${url}`)),
            ontimeout: () => reject(new Error(`Request timed out: ${url}`))
        });
    });
}

export function blobToDataURL(blob) { // convert blob to data url to download
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(blob);
    });
}

