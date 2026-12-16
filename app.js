require([
    "esri/WebMap",
    "esri/views/MapView",
    "esri/core/reactiveUtils"
], function (WebMap, MapView, reactiveUtils) {

    const webmap = new WebMap({
    portalItem: {
        id: "02941c0a22cc4fbfa46da8e080e55e03"
    }
});

    const view = new MapView({
        container: "viewDiv",
        map: webmap
    });

    const format = new Intl.NumberFormat("lv-LV", {
        maximumFractionDigits: 2
    });

    let requestId = 0;

    function showError(error) {
        console.error(error);

        document.getElementById("buildingCount").textContent = "—";
        document.getElementById("totalArea").textContent = "—";
        document.getElementById("averageArea").textContent = "—";
    }

    view.when(async function () {
console.log("BROČĒNU KARTES SLĀŅI:");

webmap.allLayers.forEach(layer => {
    console.log({
        nosaukums: layer.title,
        tips: layer.type,
        id: layer.id,
        url: layer.url
    });
});
        const buildings = webmap.allLayers.find(
    layer => layer.type === "feature" &&
             layer.title === "Buildings"
);

        if (!buildings) {
            throw new Error("Ēku slānis nav atrasts!");
        }

        await buildings.load();

        const areaField = buildings.fields.find(
            field =>
                field.name.toLowerCase() === "buildingarea" ||
                field.alias === "Ēkas platība (m²)"
        );

        if (!areaField) {
            throw new Error("Ēku platības lauks nav atrasts!");
        }

        async function updateStatistics() {

            const currentRequest = ++requestId;

            try {
                const query = buildings.createQuery();

                query.geometry = view.extent.clone();
                query.spatialRelationship = "intersects";
                query.returnGeometry = false;

                query.outStatistics = [
                    {
                        statisticType: "count",
                        onStatisticField: buildings.objectIdField,
                        outStatisticFieldName: "building_count"
                    },
                    {
                        statisticType: "sum",
                        onStatisticField: areaField.name,
                        outStatisticFieldName: "total_area"
                    },
                    {
                        statisticType: "avg",
                        onStatisticField: areaField.name,
                        outStatisticFieldName: "average_area"
                    }
                ];

                const result = await buildings.queryFeatures(query);

                if (currentRequest !== requestId) return;

                const stats = result.features[0]?.attributes || {};

                document.getElementById("buildingCount").textContent =
                    format.format(stats.building_count ?? 0);

                document.getElementById("totalArea").textContent =
                    stats.total_area == null
                        ? "—"
                        : format.format(stats.total_area);

                document.getElementById("averageArea").textContent =
                    stats.average_area == null
                        ? "—"
                        : format.format(stats.average_area);

            } catch (error) {
                if (currentRequest === requestId) {
                    showError(error);
                }
            }
        }

        reactiveUtils.watch(
            () => view.stationary,
            stationary => {
                if (stationary) {
                    updateStatistics();
                }
            }
        );

        updateStatistics();

    }).catch(showError);

});