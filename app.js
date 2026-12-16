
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

        const buildings = webmap.allLayers.find(
            layer =>
                layer.type === "feature" &&
                layer.title === "Buildings"
        );

        if (!buildings) {
            throw new Error("Ēku slānis nav atrasts!");
        }

        await buildings.load();

        // Atrodam ēku kontūru garuma lauku
        const lengthField = buildings.fields.find(
            field => field.name === "Shape__Length"
        );

        if (!lengthField) {
            throw new Error("Ēku garuma lauks nav atrasts!");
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
                        onStatisticField: lengthField.name,
                        outStatisticFieldName: "total_length"
                    },
                    {
                        statisticType: "avg",
                        onStatisticField: lengthField.name,
                        outStatisticFieldName: "average_length"
                    }
                ];

                const result = await buildings.queryFeatures(query);

                if (currentRequest !== requestId) return;

                const stats =
                    result.features[0]?.attributes || {};

                document.getElementById("buildingCount").textContent =
                    format.format(stats.building_count ?? 0);

                document.getElementById("totalArea").textContent =
                    stats.total_length == null
                        ? "—"
                        : format.format(stats.total_length);

                document.getElementById("averageArea").textContent =
                    stats.average_length == null
                        ? "—"
                        : format.format(stats.average_length);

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
